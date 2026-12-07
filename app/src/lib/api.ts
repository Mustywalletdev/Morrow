/** Client for the site's own edge API (app/worker/api.ts). Same origin in production. */
const or = (v: string | undefined, fallback: string) => (v !== undefined && v !== "" ? v : fallback);
/** Set NEXT_PUBLIC_API_BASE to the deployed site when running `next dev` locally. */
export const API_BASE = or(process.env.NEXT_PUBLIC_API_BASE, "");

export interface MarketTicker {
  /** e.g. "SOL-PERP" */
  symbol: string;
  /** e.g. "SOL" */
  base: string;
  /** Listed on Velocity devnet (otherwise watch-only). */
  tradable: boolean;
  price: number | null;
  bid?: number;
  ask?: number;
  time?: string;
  /** percent */
  change24h?: number | null;
  high24h?: number | null;
  low24h?: number | null;
  volume24h?: number | null;
}
export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}
export interface PythUpdate {
  feedIds: number[];
  hex: string;
  channel: string;
  timestampUs: string | null;
  prices: Record<number, number | null>;
}

async function get<T>(path: string): Promise<T> {
  const r = await fetch(`${API_BASE}${path}`);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((body as { error?: string }).error ?? `HTTP ${r.status}`);
  return body as T;
}

export const api = {
  health: () => get<{ pyth: boolean; rpc: "helius" | "public"; markets: string }>("/api/health"),
  markets: () => get<{ source: string; markets: MarketTicker[] }>("/api/markets"),
  candles: (symbol: string, tf = 900) => get<{ candles: Candle[] }>(`/api/candles?symbol=${encodeURIComponent(symbol)}&tf=${tf}`),
  pythUpdate: (feedIds: number[]) => get<PythUpdate>(`/api/pyth/update?feeds=${feedIds.join(",")}`),
};
