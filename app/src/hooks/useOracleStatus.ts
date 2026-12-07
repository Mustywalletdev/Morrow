"use client";
/** How fresh a market's oracle is. Devnet only: the localnet oracle is controlled and always fresh. */
import { useMorrowContext } from "./MorrowContext";
import { useAsync } from "./useAsync";
import { CLUSTER, VELOCITY_ENV } from "@/lib/config";

/** Heuristic: a feed this old means nobody is publishing; Velocity rejects fills against stale oracles. */
export const STALE_AFTER_SEC = 120;

export interface OracleStatus {
  publishedAt: number | null;
  ageSec: number | null;
  stale: boolean;
}

export function useOracleStatus(market: string) {
  const { connection, refreshKey } = useMorrowContext();
  const { data } = useAsync<OracleStatus | null>(async () => {
    if (CLUSTER !== "devnet") return null;
    // Read directly (no wallet or venue needed), so the status shows before a wallet connects.
    const { velocityOraclePublishedAt } = await import("@/lib/perps/velocity");
    const publishedAt = await velocityOraclePublishedAt(connection, market, VELOCITY_ENV);
    if (publishedAt == null) return { publishedAt: null, ageSec: null, stale: false };
    const ageSec = Math.max(0, (Date.now() - publishedAt) / 1000);
    return { publishedAt, ageSec, stale: ageSec > STALE_AFTER_SEC };
  }, [connection, market, Math.floor(refreshKey / 4)]);
  return data ?? null;
}

export function humanAge(sec: number): string {
  if (sec < 90) return `${Math.round(sec)} s`;
  if (sec < 5400) return `${Math.round(sec / 60)} min`;
  if (sec < 172_800) return `${Math.round(sec / 3600)} h`;
  return `${Math.round(sec / 86_400)} days`;
}
