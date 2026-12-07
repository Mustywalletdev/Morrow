/** Human <-> base-unit conversion. Amounts are stored as bigint base units everywhere. */
export function formatUnits(v: bigint, decimals: number, maxFraction = decimals): string {
  const neg = v < 0n;
  const a = neg ? -v : v;
  const base = 10n ** BigInt(decimals);
  const whole = (a / base).toLocaleString("en-US");
  let frac = (a % base).toString().padStart(decimals, "0").slice(0, maxFraction).replace(/0+$/, "");
  if (frac.length < 2 && maxFraction >= 2) frac = frac.padEnd(2, "0");
  return `${neg ? "-" : ""}${whole}${frac ? "." + frac : ""}`;
}

/** Dollar display of a quote-token amount, truncated (never rounded up) to cents. */
export const usd = (v: bigint, decimals = 6) => `${v < 0n ? "-" : ""}$${formatUnits(v < 0n ? -v : v, decimals, 2)}`;

/** Parses "12.5" into base units; throws on bad input or too many decimals. */
export function parseUnits(s: string, decimals: number): bigint {
  const t = s.trim().replace(/,/g, "");
  if (t === "" || t === "." || !/^\d*(\.\d*)?$/.test(t)) throw new Error("Enter a number");
  const [w, f = ""] = t.split(".");
  if (f.length > decimals) throw new Error(`At most ${decimals} decimals`);
  return BigInt(w || "0") * 10n ** BigInt(decimals) + BigInt(f.padEnd(decimals, "0") || "0");
}

export const shortKey = (k: { toBase58(): string } | string) => {
  const s = typeof k === "string" ? k : k.toBase58();
  return `${s.slice(0, 4)}…${s.slice(-4)}`;
};

export const fmtDate = (unix: number) => new Date(unix * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const fmtDateTime = (unix: number) => new Date(unix * 1000).toLocaleString("en-GB");
