"use client";
/** Live, wallet-free data: protocol usage on-chain, and market prices/candles from the site's API. */
import { useEffect, useState } from "react";
import { Connection } from "@solana/web3.js";
import { useAsync } from "./useAsync";
import { api, type Candle, type MarketTicker } from "@/lib/api";
import { MorrowClient, type ActivityEntry, type ProtocolStats } from "@/lib/morrow/client";
import { MORROW_PROGRAM_ID, resolveRpcUrl } from "@/lib/config";

/** Re-runs every `ms` while the page is visible. */
function useTicker(ms: number) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && setN((x) => x + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
  return n;
}

export function useProtocolStats(morrow?: MorrowClient) {
  const tick = useTicker(30_000);
  const { data, error, loading } = useAsync<{ stats: ProtocolStats; activity: ActivityEntry[] }>(async () => {
    const m = morrow ?? new MorrowClient(new Connection(await resolveRpcUrl(), "confirmed"), MORROW_PROGRAM_ID);
    const [stats, activity] = await Promise.all([m.fetchProtocolStats(), m.fetchRecentActivity(25)]);
    // Deposit/withdraw events carry only the vault address; name them from the vault accounts.
    const names = new Map(stats.vaults.map((v) => [v.address.toBase58(), v.name]));
    for (const a of activity) if (a.vault && !a.vaultName) a.vaultName = names.get(a.vault.toBase58());
    return { stats, activity };
  }, [tick, morrow]);
  return { stats: data?.stats ?? null, activity: data?.activity ?? [], error, loading: loading && !data };
}

export function useMarkets(ms = 5000) {
  const tick = useTicker(ms);
  const { data, error } = useAsync<MarketTicker[]>(async () => (await api.markets()).markets, [tick]);
  return { markets: data ?? null, error };
}

export function useCandles(symbol: string, tf: number) {
  const tick = useTicker(30_000);
  const { data, error } = useAsync<Candle[]>(async () => (await api.candles(symbol, tf)).candles, [symbol, tf, tick]);
  return { candles: data ?? null, error };
}
