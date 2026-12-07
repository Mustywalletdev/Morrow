/**
 * Pure allocation maths. Must match `program/programs/morrow/src/math.rs` exactly;
 * both are checked against `program/tests/fixtures/allocation.json`.
 * All amounts are bigint base units of the savings mint.
 */
export const BPS_DENOMINATOR = 10_000n;
export const U64_MAX = 2n ** 64n - 1n;

export interface AllocationPlan {
  /** max(0, pnl - hwm) */
  eligible: bigint;
  /** One amount per active split, in split order. */
  amounts: bigint[];
  total: bigint;
  /** True when the sum was cut down to `maxTotal`. */
  capped: boolean;
}

export function eligibleProfit(cumulativePnl: bigint, highWaterMark: bigint): bigint {
  const d = cumulativePnl - highWaterMark;
  return d > 0n ? d : 0n;
}

/** amount_i = floor(eligible * bps_i / 10_000); if the sum exceeds maxTotal each becomes floor(amount_i * maxTotal / sum). */
export function planAllocation(cumulativePnl: bigint, highWaterMark: bigint, bps: number[], maxTotal: bigint): AllocationPlan {
  const eligible = eligibleProfit(cumulativePnl, highWaterMark);
  let amounts = bps.map((b) => (eligible * BigInt(b)) / BPS_DENOMINATOR);
  let sum = amounts.reduce((a, b) => a + b, 0n);
  const capped = sum > maxTotal;
  if (capped) {
    amounts = amounts.map((a) => (a * maxTotal) / sum);
    sum = amounts.reduce((a, b) => a + b, 0n);
  }
  if (eligible > U64_MAX || sum > U64_MAX) throw new Error("MathOverflow");
  return { eligible, amounts, total: sum, capped };
}

/** What stays in the trading account if `bps` are applied to `eligible`. */
export function keptInTrading(eligible: bigint, plan: AllocationPlan): bigint {
  return eligible - plan.total;
}
