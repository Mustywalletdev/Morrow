"use client";
/**
 * Trade: market bar, chart and order ticket side by side, then account and positions.
 * SOL, BTC and ETH trade on Velocity devnet; HYPE and ZEC are Velocity mainnet markets shown watch-only.
 * On devnet every order first posts a fresh Pyth Pro price on-chain (see usePerps), so fills don't depend
 * on Velocity's own devnet price pusher.
 */
import { useEffect, useState } from "react";
import { ArrowDownToLine, Coins, Droplets, Eye, Gauge, Radio, TrendingDown, TrendingUp, TriangleExclamationPoint, X, Zap } from "lucide-react";
import { usePerps } from "@/hooks/usePerps";
import { useAllocationPreview, useMorrowUser } from "@/hooks/useMorrow";
import { useMorrowContext } from "@/hooks/MorrowContext";
import { humanAge, useOracleStatus } from "@/hooks/useOracleStatus";
import { useFaucet } from "@/hooks/useFaucet";
import { useMarkets } from "@/hooks/useLive";
import TxStatus from "@/components/TxStatus";
import type { TxState } from "@/hooks/useSendTx";
import AllocationPrompt from "@/components/AllocationPrompt";
import { Stat } from "@/components/app/kit";
import { ConnectButtons } from "@/components/app/ConnectButtons";
import { MarketChart } from "@/components/live/MarketChart";
import { fmtPrice } from "@/components/live/MarketStrip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { MarketTicker } from "@/lib/api";
import { CLUSTER, RPC_URL } from "@/lib/config";
import { localnet } from "@/lib/localnet";
import { formatUnits, parseUnits, usd } from "@/lib/format";
import { cn } from "@/lib/utils";

const BASE_DECIMALS = 9; // perp base size precision
const SIZE_PRESETS: Record<string, string[]> = { SOL: ["0.1", "0.5", "1"], BTC: ["0.001", "0.005", "0.01"], ETH: ["0.01", "0.05", "0.1"] };
const compact = (n: number | null | undefined) =>
  n == null ? "–" : n.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 });

export default function TradePage() {
  const { pythLive } = useMorrowContext();
  const { markets } = useMarkets();
  const [base, setBase] = useState("SOL");
  // /app/trade?m=BTC opens on that market (links from the Overview).
  useEffect(() => {
    const m = new URLSearchParams(window.location.search).get("m")?.toUpperCase();
    if (m && /^[A-Z]{2,6}$/.test(m)) setBase(m);
  }, []);
  const ticker = markets?.find((m) => m.base === base) ?? null;
  const tradable = ticker ? ticker.tradable : ["SOL", "BTC", "ETH"].includes(base);
  const market = `${base}-PERP`;
  const oracle = useOracleStatus(tradable ? market : "SOL-PERP");
  // Velocity's own devnet pusher can stop. With the site's Pyth Pro relay on, each order posts a fresh price first.
  const fresh = CLUSTER === "devnet" && !!pythLive;
  const stale = !!oracle?.stale && !fresh;
  const perps = usePerps(); // one snapshot for the whole page

  return (
    <div className="space-y-5">
      <MarketBar markets={markets} selected={base} onSelect={setBase} />

      {stale && (
        <details className="group rounded-2xl bg-[#ffb37a]/[0.07] text-sm ring-1 ring-[#ffb37a]/20">
          <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
            <TriangleExclamationPoint className="size-4 shrink-0 text-[#ffb37a]" />
            <span className="flex-1 text-[#ffcfa8]">Orders are paused: Velocity&apos;s test price feed is offline.</span>
            <span className="shrink-0 text-xs text-white/45 group-open:hidden">Why?</span>
          </summary>
          <p className="-mt-1 px-4 pb-4 pl-11 text-white/55">
            Velocity stopped updating its devnet price {oracle?.ageSec != null ? `${humanAge(oracle.ageSec)} ago` : "a while ago"} and won&apos;t fill orders at an old
            price. MORROW posts a fresh Pyth price with each order once the site&apos;s Pyth key is set. Prices, the chart, vaults and splits work now.
          </p>
        </details>
      )}

      {/* Phones: chart, ticket, account. Desktop: chart over account on the left, ticket and collateral on the right. */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="min-w-0 lg:col-start-1 lg:row-start-1">
          <MarketHeader ticker={ticker} market={market} tradable={tradable} fresh={fresh} stale={stale} hasOracle={!!oracle} />
          <CardContent className="pt-2">
            <MarketChart symbol={base} height={380} />
          </CardContent>
        </Card>
        <div className="min-w-0 space-y-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <OrderTicket perps={perps} market={market} base={base} tradable={tradable} stale={stale} fresh={fresh} refPrice={ticker?.price ?? null} />
          <Collateral perps={perps} />
        </div>
        <Account perps={perps} market={market} stale={stale} className="min-w-0 lg:col-start-1 lg:row-start-2" />
      </div>
    </div>
  );
}

function MarketBar({ markets, selected, onSelect }: { markets: MarketTicker[] | null; selected: string; onSelect: (b: string) => void }) {
  if (!markets)
    return (
      <div className="flex gap-2 overflow-hidden">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-40 shrink-0 rounded-2xl" />
        ))}
      </div>
    );
  return (
    <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0">
      <div className="flex w-max gap-2 md:grid md:w-auto md:grid-cols-5">
        {markets.map((m) => {
          const ch = m.change24h ?? null;
          return (
            <button
              key={m.base}
              onClick={() => onSelect(m.base)}
              aria-pressed={selected === m.base}
              className={cn(
                "flex min-w-36 items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left ring-1 transition-colors md:min-w-0",
                selected === m.base ? "bg-white/[0.08] ring-white/25" : "bg-white/[0.02] ring-line hover:bg-white/[0.05]",
              )}
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white font-mono text-[9px] font-semibold text-ink">{m.base}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-xs font-medium text-white/85">
                  {m.symbol}
                  {!m.tradable && <Eye className="size-3 text-white/35" aria-label="watch only" />}
                </span>
                <span className="flex items-baseline gap-2 font-mono text-[13px] font-feature-tnum">
                  {fmtPrice(m.price)}
                  {ch != null && <span className={cn("text-[11px]", ch >= 0 ? "text-gain" : "text-loss")}>{(ch >= 0 ? "+" : "") + ch.toFixed(2)}%</span>}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MarketHeader({
  ticker,
  market,
  tradable,
  fresh,
  stale,
  hasOracle,
}: {
  ticker: MarketTicker | null;
  market: string;
  tradable: boolean;
  fresh: boolean;
  stale: boolean;
  hasOracle: boolean;
}) {
  const ch = ticker?.change24h ?? null;
  return (
    <div className="flex flex-wrap items-end gap-x-8 gap-y-3 px-6 pt-5">
      <div>
        <div className="flex items-center gap-2 text-sm text-white/60">
          {market}
          {!tradable ? (
            <Badge>
              <Eye className="size-3" /> Watch only
            </Badge>
          ) : (
            hasOracle && (
              <Badge variant={stale ? "loss" : "gain"}>
                <span className={cn("size-1.5 rounded-full", stale ? "bg-loss" : "bg-gain")} />
                {fresh ? "Pyth live" : stale ? "Feed paused" : "Feed live"}
              </Badge>
            )
          )}
        </div>
        <div className="mt-1 flex items-baseline gap-3">
          <span className="font-display text-3xl font-medium tracking-tight font-feature-tnum md:text-4xl">{fmtPrice(ticker?.price)}</span>
          {ch != null && <span className={cn("font-mono text-sm", ch >= 0 ? "text-gain" : "text-loss")}>{(ch >= 0 ? "+" : "") + ch.toFixed(2)}%</span>}
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-x-6 text-xs">
        {[
          ["24h high", fmtPrice(ticker?.high24h)],
          ["24h low", fmtPrice(ticker?.low24h)],
          ["24h volume", compact(ticker?.volume24h)],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="text-white/40">{k}</dt>
            <dd className="mt-0.5 font-mono text-white/80 font-feature-tnum">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

type Perps = ReturnType<typeof usePerps>;
/** The page shares one transaction state; each card shows (and toasts) only its own kind of transaction. */
const only = (tx: TxState, ...prefixes: string[]): TxState =>
  tx.state !== "idle" && prefixes.some((p) => tx.label.startsWith(p)) ? tx : { state: "idle" };

function OrderTicket({
  perps,
  market,
  base,
  tradable,
  stale,
  fresh,
  refPrice,
}: {
  perps: Perps;
  market: string;
  base: string;
  tradable: boolean;
  stale: boolean;
  fresh: boolean;
  refPrice: number | null;
}) {
  const { wallet } = useMorrowContext();
  const { snapshot, venueReady, venueError, open, tx, busy } = perps;
  const [side, setSide] = useState<"long" | "short">("long");
  const [size, setSize] = useState("0.1");
  const [inputError, setInputError] = useState<string | null>(null);
  const presets = SIZE_PRESETS[base] ?? ["0.1", "0.5", "1"];
  const num = Number(size);
  const notional = refPrice != null && isFinite(num) ? num * refPrice : null;

  const submit = () => {
    try {
      setInputError(null);
      const s = parseUnits(size, BASE_DECIMALS);
      if (s <= 0n) throw new Error("Size must be positive");
      open(market, side, s);
    } catch (e) {
      setInputError((e as Error).message);
    }
  };

  let action: React.ReactNode;
  if (!tradable) action = <Button size="lg" variant="subtle" className="w-full" disabled>Watch only on devnet</Button>;
  else if (!wallet) action = <ConnectButtons full size="lg" />;
  else if (venueError) action = <p className="text-sm text-loss">Velocity: {venueError}</p>;
  else if (!venueReady || !snapshot) action = <Button size="lg" variant="subtle" className="w-full" disabled>Loading account…</Button>;
  else if (!snapshot.hasAccount || snapshot.collateral === 0n)
    action = <Button size="lg" variant="subtle" className="w-full" disabled>Deposit collateral first</Button>;
  else
    action = (
      <Button size="lg" variant={side === "long" ? "gain" : "loss"} className="w-full capitalize" disabled={busy || stale} onClick={submit}>
        {stale ? "Price feed paused" : `${side} ${market}`}
      </Button>
    );

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="grid grid-cols-2 gap-1 rounded-full bg-white/[0.05] p-1 ring-1 ring-line">
          {(["long", "short"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSide(s)}
              aria-pressed={side === s}
              className={cn(
                "flex h-10 items-center justify-center gap-1.5 rounded-full text-sm font-medium capitalize transition-colors",
                side === s ? (s === "long" ? "bg-gain text-ink" : "bg-loss text-white") : "text-white/55 hover:text-white",
              )}
            >
              {s === "long" ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />} {s}
            </button>
          ))}
        </div>
        <div className="mt-5">
          <Label htmlFor="size">Size</Label>
          <div className="relative">
            <Input id="size" value={size} onChange={(e) => setSize(e.target.value)} inputMode="decimal" className="h-14 pr-16 text-lg" disabled={!tradable} />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-white/40">{base}</span>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {presets.map((p) => (
              <button
                key={p}
                onClick={() => setSize(p)}
                disabled={!tradable}
                className={cn("h-9 rounded-xl font-mono text-xs ring-1 transition-colors disabled:opacity-40", size === p ? "bg-white/10 ring-white/20" : "ring-line hover:bg-white/[0.05]")}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
        <dl className="mt-5 space-y-2 text-sm">
          <div className="flex justify-between text-white/50">
            <dt>Reference price</dt>
            <dd className="font-mono text-white/80">{fmtPrice(refPrice)}</dd>
          </div>
          <div className="flex justify-between text-white/50">
            <dt>Notional</dt>
            <dd className="font-mono text-white/80">{notional != null ? `$${notional.toLocaleString("en-US", { maximumFractionDigits: 2 })}` : "–"}</dd>
          </div>
          <div className="flex justify-between text-white/50">
            <dt>Order type</dt>
            <dd className="text-white/80">Market</dd>
          </div>
        </dl>
        <div className="mt-5">{action}</div>
        {inputError && <p className="mt-3 text-sm text-loss">{inputError}</p>}
        <TxStatus status={only(tx, "Open")} />
        <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-white/35">
          {tradable ? (
            <>
              <Zap className={cn("mt-px size-3 shrink-0", fresh ? "text-lime" : "text-white/35")} />
              {fresh ? "Each order posts a fresh signed Pyth price on-chain first. " : ""}
              Fills come from Velocity&apos;s devnet market and can differ from the reference price. Test dollars only.
            </>
          ) : (
            <>
              <Eye className="mt-px size-3 shrink-0" />
              {market} trades on Velocity mainnet and isn&apos;t listed on devnet yet, so it&apos;s watch-only here.
            </>
          )}
        </p>
      </CardContent>
    </Card>
  );
}

function Collateral({ perps }: { perps: Perps }) {
  const { wallet } = useMorrowContext();
  const { snapshot, deposit, tx, busy } = perps;
  const faucet = useFaucet();
  const [amt, setAmt] = useState("200");
  const [err, setErr] = useState<string | null>(null);
  if (!wallet) return null;
  const lowSol = snapshot != null && snapshot.solBalance < 0.02;
  const noQuote = snapshot != null && snapshot.walletQuote === 0n;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Collateral</CardTitle>
        <span className="text-xs text-white/40">{snapshot ? `${usd(snapshot.walletQuote)} in wallet` : "…"}</span>
      </CardHeader>
      <CardContent>
        {lowSol && (
          <Button size="sm" variant="subtle" className="mb-3 w-full" onClick={faucet.airdropSol} disabled={faucet.sol.state === "pending"}>
            <Droplets /> {faucet.sol.state === "pending" ? "Requesting…" : "Get devnet SOL for fees"}
          </Button>
        )}
        {noQuote && faucet.canMintDusdt && (
          <Button size="sm" variant="subtle" className="mb-3 w-full" onClick={faucet.mintDusdt} disabled={faucet.dusdtBusy || lowSol}>
            <Coins /> Get 1,000 test dUSDT
          </Button>
        )}
        <div className="relative">
          <Input value={amt} onChange={(e) => setAmt(e.target.value)} inputMode="decimal" className="pr-20" />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-white/40">dUSDT</span>
        </div>
        <Button
          variant="subtle"
          className="mt-3 w-full"
          disabled={busy || !snapshot || noQuote}
          onClick={() => {
            try {
              setErr(null);
              const a = parseUnits(amt, 6);
              if (a <= 0n) throw new Error("Amount must be positive");
              deposit(a);
            } catch (e) {
              setErr((e as Error).message);
            }
          }}
        >
          <ArrowDownToLine /> {snapshot?.hasAccount ? "Deposit collateral" : "Create account and deposit"}
        </Button>
        {err && <p className="mt-2 text-sm text-loss">{err}</p>}
        {faucet.sol.message && <p className={cn("mt-2 text-xs", faucet.sol.state === "failed" ? "text-loss" : "text-gain")}>{faucet.sol.message}</p>}
        <TxStatus status={faucet.dusdtTx} />
        <TxStatus status={only(tx, "Deposit")} />
        <p className="mt-3 text-xs text-white/35">Collateral stays on Velocity. MORROW only ever withdraws the amount you choose to save.</p>
      </CardContent>
    </Card>
  );
}

function Account({ perps, market, stale, className }: { perps: Perps; market: string; stale: boolean; className?: string }) {
  const { wallet, localnetInfo, refresh } = useMorrowContext();
  const { snapshot, close, tx, busy } = perps;
  const { config } = useMorrowUser();
  const { preview } = useAllocationPreview();
  const [closeSize, setCloseSize] = useState("");
  const [promptHidden, setPromptHidden] = useState(false);
  const [newPrice, setNewPrice] = useState("");
  const [err, setErr] = useState<string | null>(null);
  if (!wallet)
    return (
      <Card className={cn("px-6 py-8 text-center text-sm text-white/45", className)}>
        Connect a wallet to see your collateral, positions and profit ready to save.
      </Card>
    );
  const price = snapshot?.prices[market] ?? null;
  const afterClose = async (p: Promise<string | null>) => {
    if (await p) setPromptHidden(false);
  };
  return (
    <div className={cn("space-y-5", className)}>
      {!promptHidden && config && <AllocationPrompt onSkip={() => setPromptHidden(true)} />}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Collateral" value={snapshot ? usd(snapshot.collateral) : "–"} hint={snapshot ? `${usd(snapshot.freeCollateral)} free` : undefined} icon={Gauge} loading={!snapshot} />
        <Stat
          label="Realized PnL"
          value={snapshot ? usd(snapshot.realizedPnl) : "–"}
          tone={snapshot && snapshot.realizedPnl > 0n ? "gain" : snapshot && snapshot.realizedPnl < 0n ? "loss" : undefined}
          hint="After fees and funding"
          icon={TrendingUp}
          loading={!snapshot}
        />
        <Stat label="High-water mark" value={config ? usd(config.highWaterMark) : "–"} hint={config ? "Already counted" : "Activate on Overview"} icon={Radio} />
        <Stat label="Ready to save" value={preview ? usd(preview.plan.eligible) : "–"} tone="lime" hint={preview?.blocked ?? "Above your mark"} icon={ArrowDownToLine} />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Open positions</CardTitle>
          {CLUSTER === "localnet" && localnetInfo?.makerQuote && market === "SOL-PERP" && (
            <span className="font-mono text-xs text-white/40">
              maker bid ${localnetInfo.makerQuote.bid} · ask ${localnetInfo.makerQuote.ask}
            </span>
          )}
        </CardHeader>
        <CardContent>
          {!snapshot ? (
            <Skeleton className="h-24 rounded-2xl" />
          ) : snapshot.positions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 py-10 text-center text-sm text-white/40">No open positions.</div>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {snapshot.positions.map((p) => (
                <li key={p.market} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-3 text-sm">
                  <div className="flex min-w-32 items-center gap-2">
                    {p.market}
                    <Badge variant={p.side === "long" ? "gain" : "loss"}>{p.side}</Badge>
                  </div>
                  <div className="font-mono text-white/70">
                    {formatUnits(p.size, BASE_DECIMALS, 4)} @ ${p.entryPrice.toFixed(4)}
                  </div>
                  <div className={cn("font-mono", p.unrealizedPnl > 0n ? "text-gain" : p.unrealizedPnl < 0n ? "text-loss" : "")}>{usd(p.unrealizedPnl)}</div>
                  <div className="ml-auto flex items-center gap-2">
                    <Input value={closeSize} onChange={(e) => setCloseSize(e.target.value)} placeholder="size" className="h-9 w-20 text-xs" />
                    <Button
                      size="sm"
                      variant="subtle"
                      disabled={busy || stale}
                      onClick={() => {
                        try {
                          setErr(null);
                          afterClose(close(p.market, parseUnits(closeSize, BASE_DECIMALS)));
                        } catch (e) {
                          setErr((e as Error).message);
                        }
                      }}
                    >
                      Part
                    </Button>
                    <Button size="sm" variant="primary" disabled={busy || stale} onClick={() => afterClose(close(p.market))}>
                      <X /> Close
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {err && <p className="mt-2 text-sm text-loss">{err}</p>}
          <TxStatus status={only(tx, "Close", "Partially close")} />
        </CardContent>
      </Card>

      {CLUSTER === "localnet" && (
        <Card className="border-lime/15">
          <CardHeader>
            <CardTitle className="text-lime/80">Local fork · oracle control</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2">
            <Input value={newPrice} onChange={(e) => setNewPrice(e.target.value)} placeholder={price?.toFixed(4)} className="h-9 w-32" />
            {[-2, 2, 4].map((pct) => (
              <Button key={pct} size="sm" variant="subtle" onClick={() => price && setNewPrice((price * (1 + pct / 100)).toFixed(4))}>
                {pct > 0 ? "+" : ""}
                {pct}%
              </Button>
            ))}
            <Button
              size="sm"
              variant="primary"
              onClick={async () => {
                const { toast } = await import("sonner");
                try {
                  const r = await localnet.setPrice(RPC_URL, market, Number(newPrice));
                  toast.success(`${r.symbol} oracle set to $${r.price}`);
                  setTimeout(refresh, 1500);
                } catch (e) {
                  toast.error((e as Error).message);
                }
              }}
            >
              Set price
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
