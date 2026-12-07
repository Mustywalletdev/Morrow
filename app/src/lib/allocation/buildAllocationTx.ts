/**
 * The one-tap "save my profit" transaction (spec §8):
 *   [computeBudget, <venue: settle realized PnL + withdraw W to the owner's ATA>, morrow.allocate(maxTotal = W)]
 * Atomic: if any step fails nothing moves. `allocate` reads the PnL the settle step just wrote,
 * so the preview below predicts it from the venue's settled + pending-settle PnL.
 */
import { ComputeBudgetProgram, PublicKey, Transaction, type Connection } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import type { PerpsVenue } from "../perps/types";
import type { MorrowClient, UserConfig } from "../morrow/client";
import { planAllocation, type AllocationPlan } from "./math";

export interface AllocationPreview {
  cumulativePnl: bigint;
  highWaterMark: bigint;
  /** Plan with no cap: what the splits ask for. */
  wanted: AllocationPlan;
  /** Plan actually sent: capped to what can be withdrawn now. */
  plan: AllocationPlan;
  freeCollateral: bigint;
  /** Amount withdrawn from the venue = maxTotal passed to allocate. */
  withdrawAmount: bigint;
  /** Eligible profit that stays in the trading account. */
  keptInTrading: bigint;
  vaultIds: number[];
  bps: number[];
  /** Why the button is disabled, if it is. */
  blocked: string | null;
}

export async function previewAllocation(venue: PerpsVenue, config: UserConfig | null): Promise<AllocationPreview | null> {
  if (!config) return null;
  const [cumulativePnl, freeCollateral] = await Promise.all([venue.getCumulativeRealizedPnl(), venue.getFreeCollateral()]);
  const bps = config.splits.map((s) => s.bps);
  const vaultIds = config.splits.map((s) => s.vaultId);
  const wanted = planAllocation(cumulativePnl, config.highWaterMark, bps, 2n ** 64n - 1n);
  const cap = wanted.total < freeCollateral ? wanted.total : freeCollateral > 0n ? freeCollateral : 0n;
  const plan = planAllocation(cumulativePnl, config.highWaterMark, bps, cap);
  let blocked: string | null = null;
  if (!config.splits.length) blocked = "Set at least one split first.";
  else if (wanted.eligible === 0n) blocked = "No realized profit above your high-water mark yet.";
  else if (plan.total === 0n) blocked = freeCollateral <= 0n ? "No free collateral to withdraw right now." : "Profit too small to split.";
  return {
    cumulativePnl,
    highWaterMark: config.highWaterMark,
    wanted,
    plan,
    freeCollateral,
    withdrawAmount: plan.total,
    keptInTrading: plan.eligible - plan.total,
    vaultIds,
    bps,
    blocked,
  };
}

export async function buildAllocationTx(args: {
  connection: Connection;
  venue: PerpsVenue;
  morrow: MorrowClient;
  owner: PublicKey;
  preview: AllocationPreview;
  priorityMicroLamports?: number;
}): Promise<Transaction> {
  const { connection, venue, morrow, owner, preview } = args;
  if (preview.blocked) throw new Error(preview.blocked);
  const mint = venue.quoteMint();
  const ata = getAssociatedTokenAddressSync(mint, owner, true);
  const budget = [ComputeBudgetProgram.setComputeUnitLimit({ units: 1_000_000 })];
  if (args.priorityMicroLamports) budget.push(ComputeBudgetProgram.setComputeUnitPrice({ microLamports: args.priorityMicroLamports }));
  const body = [...(await venue.buildWithdrawIx(preview.withdrawAmount, ata)), await morrow.allocate(owner, mint, venue.pnlAccount(), preview.withdrawAmount, preview.vaultIds)];
  // Fresh signed prices first when the venue offers them (withdraw runs a margin check), unless they
  // would push the transaction past Solana's size limit.
  const oracle = venue.freshOracleIxs ? await venue.freshOracleIxs(budget.length) : [];
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
  const make = (withOracle: boolean) => {
    const tx = new Transaction();
    tx.add(...budget, ...(withOracle ? oracle : []), ...body);
    tx.recentBlockhash = blockhash;
    tx.lastValidBlockHeight = lastValidBlockHeight;
    tx.feePayer = owner;
    return tx;
  };
  if (oracle.length) {
    const tx = make(true);
    try {
      if (tx.serialize({ requireAllSignatures: false, verifySignatures: false }).length <= 1232) return tx;
    } catch {
      // "Transaction too large": fall through
    }
  }
  return make(false);
}
