/**
 * MORROW edge API (Cloudflare Worker). Same origin as the site, so the browser needs no keys:
 *
 *   GET /api/health                      which live data sources are configured
 *   GET /api/markets                     spot ticker for SOL, BTC, ETH (Coinbase Exchange public API)
 *   GET /api/candles?symbol=SOL&tf=900   OHLC candles for the price chart (Coinbase Exchange public API)
 *   GET /api/pyth/update?feeds=6,1,2,8   one Pyth Pro (Lazer) signed update for these feeds, Solana format, ready for
 *                                        Velocity's permissionless postPythLazerOracleUpdate. Needs the
 *                                        PYTH_API_KEY secret; the key never leaves the Worker.
 *   POST /api/rpc  (and WebSocket)       Solana devnet JSON-RPC relay to Helius (needs the HELIUS_API_KEY secret).
 *                                        Only the methods the app uses are allowed.
 */
export interface ApiEnv {
  PYTH_API_KEY?: string;
  HELIUS_API_KEY?: string;
}

const PYTH_PRO_URL = "https://pyth-lazer-0.dourolabs.app/v1/latest_price";
const COINBASE = "https://api.exchange.coinbase.com";
// SOL, BTC, ETH trade on Velocity devnet; HYPE and ZEC are Velocity mainnet markets, shown watch-only.
const SYMBOLS = ["SOL", "BTC", "ETH", "HYPE", "ZEC"] as const;
const TRADABLE = new Set(["SOL", "BTC", "ETH"]);
// Velocity devnet Pyth Lazer feed ids (SDK configs.devnet): SOL 6, BTC 1, ETH 2, USDT 8 (dUSDT collateral).
const FEEDS = new Set([6, 1, 2, 8]);
// The property set Velocity's own PythLazerSubscriber requests by default. Velocity's on-chain handler
// skips an update without feedUpdateTimestamp ("next_timestamp is None").
const PROPERTIES = ["price", "bestAskPrice", "bestBidPrice", "exponent", "feedUpdateTimestamp"];
// Tried in order; the first channel the key's plan allows is used.
const CHANNELS = ["fixed_rate@200ms", "fixed_rate@1000ms", "real_time"];

function json(data: unknown, init: { status?: number; maxAge?: number } = {}) {
  return new Response(JSON.stringify(data), {
    status: init.status ?? 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": init.maxAge ? `public, max-age=${init.maxAge}` : "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** Caches GET responses at the edge for `ttl` seconds so many visitors share one upstream call. */
async function cached(request: Request, ttl: number, produce: () => Promise<Response>, ctx?: { waitUntil(p: Promise<unknown>): void }) {
  const cache = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  const key = new Request(new URL(request.url).toString(), { method: "GET" });
  if (cache) {
    const hit = await cache.match(key);
    if (hit) return hit;
  }
  const res = await produce();
  if (cache && res.ok) {
    const copy = new Response(res.clone().body, res);
    copy.headers.set("Cache-Control", `public, max-age=${ttl}`);
    const p = cache.put(key, copy);
    if (ctx) ctx.waitUntil(p);
    else await p;
  }
  return res;
}

async function markets() {
  const rows = await Promise.all(
    SYMBOLS.map(async (s) => {
      const [t, st] = await Promise.all([
        fetch(`${COINBASE}/products/${s}-USD/ticker`, { headers: { "User-Agent": "morrow-app" } }).then((r) => (r.ok ? r.json() : null)),
        fetch(`${COINBASE}/products/${s}-USD/stats`, { headers: { "User-Agent": "morrow-app" } }).then((r) => (r.ok ? r.json() : null)),
      ]) as [Record<string, string> | null, Record<string, string> | null];
      if (!t) return { symbol: `${s}-PERP`, base: s, tradable: TRADABLE.has(s), price: null };
      const price = Number(t.price);
      const open = st ? Number(st.open) : null;
      return {
        symbol: `${s}-PERP`,
        base: s,
        tradable: TRADABLE.has(s),
        price,
        bid: Number(t.bid),
        ask: Number(t.ask),
        time: t.time,
        change24h: open ? ((price - open) / open) * 100 : null, // percent
        high24h: st ? Number(st.high) : null,
        low24h: st ? Number(st.low) : null,
        volume24h: st ? Number(st.volume) : null,
      };
    }),
  );
  return json({ source: "coinbase", markets: rows }, { maxAge: 5 });
}

async function candles(url: URL) {
  const sym = (url.searchParams.get("symbol") ?? "SOL").toUpperCase().replace(/-PERP$/, "");
  if (!(SYMBOLS as readonly string[]).includes(sym)) return json({ error: "unknown symbol" }, { status: 400 });
  const tf = Number(url.searchParams.get("tf") ?? 900);
  if (![60, 300, 900, 3600, 21600, 86400].includes(tf)) return json({ error: "tf must be 60, 300, 900, 3600, 21600 or 86400" }, { status: 400 });
  const r = await fetch(`${COINBASE}/products/${sym}-USD/candles?granularity=${tf}`, { headers: { "User-Agent": "morrow-app" } });
  if (!r.ok) return json({ error: `upstream ${r.status}` }, { status: 502 });
  // Coinbase rows: [time, low, high, open, close, volume], newest first.
  const rows = (await r.json()) as number[][];
  const out = rows
    .map(([time, low, high, open, close, volume]) => ({ time, open, high, low, close, volume }))
    .sort((a, b) => a.time - b.time);
  return json({ source: "coinbase", symbol: `${sym}-PERP`, tf, candles: out }, { maxAge: Math.min(30, tf / 10) });
}

async function pythUpdate(url: URL, env: ApiEnv) {
  if (!env.PYTH_API_KEY) return json({ error: "PYTH_API_KEY is not configured on this deployment" }, { status: 503 });
  const feeds = (url.searchParams.get("feeds") ?? "").split(",").filter(Boolean).map(Number);
  if (!feeds.length || feeds.length > 4 || feeds.some((f) => !FEEDS.has(f)) || new Set(feeds).size !== feeds.length) return json({ error: "feeds must be distinct ids from 6,1,2,8" }, { status: 400 });
  let last = "";
  for (const channel of CHANNELS) {
    const r = await fetch(PYTH_PRO_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.PYTH_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ priceFeedIds: feeds, properties: PROPERTIES, formats: ["solana"], jsonBinaryEncoding: "hex", parsed: true, channel }),
    });
    if (r.ok) {
      const d = (await r.json()) as { solana?: { encoding: string; data: string }; parsed?: { timestampUs: string; priceFeeds: { priceFeedId: number; price?: string; exponent?: number }[] } };
      if (!d.solana?.data) return json({ error: "no solana payload in the response" }, { status: 502 });
      const prices: Record<number, number | null> = {};
      for (const p of d.parsed?.priceFeeds ?? []) prices[p.priceFeedId] = p.price != null && p.exponent != null ? Number(p.price) * 10 ** p.exponent : null;
      // Velocity's handler takes the feed ids in message order; take that order from the parsed payload.
      const order = (d.parsed?.priceFeeds ?? []).map((p) => p.priceFeedId);
      const feedIds = order.length === feeds.length ? order : feeds;
      return json({ feedIds, hex: d.solana.data, channel, timestampUs: d.parsed?.timestampUs ?? null, prices });
    }
    last = `${r.status} ${(await r.text()).slice(0, 200)}`;
    if (r.status === 401 || r.status === 403) break; // bad key: other channels won't help
  }
  return json({ error: `Pyth Pro: ${last}` }, { status: 502 });
}

// JSON-RPC methods the app (web3.js, Anchor, the Velocity SDK, the wallet adapter) actually calls.
const RPC_METHODS = new Set([
  "getAccountInfo", "getMultipleAccounts", "getProgramAccounts", "getBalance", "getTokenAccountBalance",
  "getTokenAccountsByOwner", "getLatestBlockhash", "getBlockHeight", "getSlot", "getSignatureStatuses",
  "getSignaturesForAddress", "getTransaction", "sendTransaction", "simulateTransaction", "requestAirdrop",
  "getMinimumBalanceForRentExemption", "getFeeForMessage", "getEpochInfo", "getVersion", "getGenesisHash",
  "getHealth", "isBlockhashValid", "getRecentPrioritizationFees", "getBlockTime",
]);
const MAX_RPC_BODY = 128 * 1024;

function upstreamRpc(env: ApiEnv) {
  return `https://devnet.helius-rpc.com/?api-key=${encodeURIComponent(env.HELIUS_API_KEY ?? "")}`;
}

// Without a Helius key there is nothing to relay to: the public devnet RPC refuses server IPs, so browsers
// call it directly instead (resolveRpcUrl in src/lib/config.ts reads /api/health).
async function rpc(request: Request, env: ApiEnv) {
  if (!env.HELIUS_API_KEY) return json({ error: "RPC relay needs the HELIUS_API_KEY secret; use https://api.devnet.solana.com" }, { status: 503 });
  // Subscriptions (signature confirmations): pass the WebSocket straight through to the same upstream.
  if (request.headers.get("Upgrade")?.toLowerCase() === "websocket") return fetch(upstreamRpc(env), request);
  if (request.method !== "POST") return json({ error: "POST JSON-RPC" }, { status: 405 });
  const text = await request.text();
  if (text.length > MAX_RPC_BODY) return json({ error: "request too large" }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: "invalid JSON" }, { status: 400 });
  }
  const calls = (Array.isArray(body) ? body : [body]) as { method?: string }[];
  if (!calls.length || calls.length > 50) return json({ error: "batch must have 1 to 50 calls" }, { status: 400 });
  const bad = calls.find((c) => !c || typeof c.method !== "string" || !RPC_METHODS.has(c.method));
  if (bad) return json({ jsonrpc: "2.0", id: null, error: { code: -32601, message: `method not allowed: ${String(bad?.method)}` } }, { status: 400 });
  const r = await fetch(upstreamRpc(env), { method: "POST", headers: { "Content-Type": "application/json" }, body: text });
  return new Response(r.body, { status: r.status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

/** Returns a Response for /api/* paths, or null for anything else. */
export async function handleApi(request: Request, env: ApiEnv, ctx?: { waitUntil(p: Promise<unknown>): void }): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/")) return null;
  try {
    if (url.pathname === "/api/rpc") return await rpc(request, env);
    if (request.method !== "GET") return json({ error: "method not allowed" }, { status: 405 });
    switch (url.pathname) {
      case "/api/health":
        return json({ pyth: !!env.PYTH_API_KEY, rpc: env.HELIUS_API_KEY ? "helius" : "public", markets: "coinbase" });
      case "/api/markets":
        return await cached(request, 5, markets, ctx);
      case "/api/candles":
        return await cached(request, 20, () => candles(url), ctx);
      case "/api/pyth/update":
        return await pythUpdate(url, env);
      default:
        return json({ error: "not found" }, { status: 404 });
    }
  } catch (e) {
    return json({ error: (e as Error).message }, { status: 500 });
  }
}
