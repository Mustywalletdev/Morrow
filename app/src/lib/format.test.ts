import { describe, expect, it } from "vitest";
import { formatUnits, parseUnits, usd } from "./format";

describe("format", () => {
  it("round-trips base units", () => {
    expect(parseUnits("12.5", 6)).toBe(12_500_000n);
    expect(parseUnits("0.000001", 6)).toBe(1n);
    expect(parseUnits("1,000", 6)).toBe(1_000_000_000n);
    expect(formatUnits(12_500_000n, 6)).toBe("12.50");
    expect(formatUnits(1n, 6)).toBe("0.000001");
    expect(usd(97_469_915n)).toBe("$97.46");
    expect(usd(-1_000_000n)).toBe("-$1.00");
  });
  it("rejects bad input", () => {
    expect(() => parseUnits("1.0000001", 6)).toThrow();
    expect(() => parseUnits("abc", 6)).toThrow();
    expect(() => parseUnits("", 6)).toThrow();
  });
});
