"use client";
/** Trading state and actions from the perps venue (Velocity). */
import { useCallback } from "react";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { useMorrowContext } from "./MorrowContext";
import { useAsync } from "./useAsync";
import { useSendTx } from "./useSendTx";
import { buildTx } from "@/lib/tx";
import type { Market, Position } from "@/lib/perps/types";

export interface PerpsSnapshot {
  hasAccount: boolean;
  positions: Position[];
  realizedPnl: bigint;
  freeCollateral: bigint;
  collateral: bigint;
  walletQuote: bigint;
  solBalance: number;
  markets: Market[];
  prices: Record<string, number | null>;
}

export function usePerps() {
  const { venue, wallet, connection, refreshKey, venueError } = useMorrowContext();
  const { data, loading, error } = useAsync<PerpsSnapshot | null>(async () => {
    if (!venue || !wallet) return null;
    await venue.refresh();
    const hasAccount = await venue.hasAccount();
    const ata = getAssociatedTokenAddressSync(venue.quoteMint(), wallet.publicKey, true);
    const [positions, realizedPnl, freeCollateral, collateral, bal, sol] = await Promise.all([
      venue.getPositions(),
      venue.getCumulativeRealizedPnl(),
      venue.getFreeCollateral(),
      venue.getCollateral(),
      connection.getTokenAccountBalance(ata).catch(() => null),
      connection.getBalance(wallet.publicKey),
    ]);
    const markets = venue.markets();
    return {
      hasAccount,
      positions,
      realizedPnl,
      freeCollateral,
      collateral,
      walletQuote: bal ? BigInt(bal.value.amount) : 0n,
      solBalance: sol / 1e9,
      markets,
      prices: Object.fromEntries(markets.map((m) => [m.symbol, venue.markPrice(m.symbol)])),
    };
  }, [venue, wallet?.publicKey.toBase58(), refreshKey]);
  const tx = useSendTx();

  /** Trades go out as [compute budget, fresh oracle prices (if available), trade instructions]. */
  const run = useCallback(
    (label: string, ixs: () => Promise<Parameters<typeof buildTx>[2]>, freshPrices = false) =>
      tx.send(label, async () => {
        if (!venue || !wallet) throw new Error("Venue not ready");
        await venue.refresh();
        const oracle = freshPrices && venue.freshOracleIxs ? await venue.freshOracleIxs(1) : [];
        return buildTx(connection, wallet.publicKey, [...oracle, ...(await ixs())], 1_000_000);
      }),
    [tx, venue, wallet, connection],
  );

  return {
    venueReady: !!venue,
    venueError,
    snapshot: data ?? null,
    loading: loading && data === undefined,
    error,
    deposit: (amount: bigint) => run("Deposit collateral", () => venue!.depositCollateral(amount)),
    open: (market: string, side: "long" | "short", size: bigint) => run(`Open ${side} ${market}`, () => venue!.openPosition({ market, side, size }), true),
    close: (market: string, size?: bigint) => run(size ? `Partially close ${market}` : `Close ${market}`, () => venue!.closePosition({ market, size }), true),
    tx: tx.status,
    busy: tx.busy,
  };
}
