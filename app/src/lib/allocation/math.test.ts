import { describe, expect, it } from "vitest";
import fixtures from "../../../../program/tests/fixtures/allocation.json";
import { planAllocation } from "./math";

describe("planAllocation matches the on-chain fixtures", () => {
  for (const f of fixtures) {
    it(f.name, () => {
      const p = planAllocation(BigInt(f.cumulativePnl), BigInt(f.highWaterMark), f.bps, BigInt(f.maxTotal));
      expect(p.eligible.toString()).toBe(f.expected.eligible);
      expect(p.amounts.map(String)).toEqual(f.expected.amounts);
      expect(p.total.toString()).toBe(f.expected.total);
      expect(p.capped).toBe(f.expected.capped);
    });
  }
  it("never allocates more than eligible", () => {
    for (let e = 0n; e < 200n; e++) {
      const p = planAllocation(e, 0n, [3333, 3333, 3334], 10n ** 18n);
      expect(p.total <= e).toBe(true);
    }
  });
});
