"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMorrowUser, useVaults } from "@/hooks/useMorrow";
import TxStatus from "@/components/TxStatus";
import { MAX_SPLITS } from "@/lib/morrow/client";
import { planAllocation } from "@/lib/allocation/math";
import { usd } from "@/lib/format";

const EXAMPLE_PROFIT = 1_000_000_000n; // $1,000

/** Percent string with up to 2 decimals -> basis points. */
function toBps(s: string): number | null {
  if (s.trim() === "") return 0;
  if (!/^\d+(\.\d{0,2})?$/.test(s.trim())) return null;
  return Math.round(Number(s) * 100);
}

export default function Settings() {
  const { config, setSplits, tx, busy } = useMorrowUser();
  const { vaults } = useVaults();
  const [pct, setPct] = useState<Record<number, string>>({});

  // Reset the form only when the on-chain splits change, not on every background refresh.
  const savedKey = config ? config.splits.map((s) => `${s.vaultId}:${s.bps}`).join(",") : null;
  useEffect(() => {
    if (!config) return;
    const m: Record<number, string> = {};
    for (const s of config.splits) m[s.vaultId] = String(s.bps / 100);
    setPct(m);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedKey]);

  if (!config) return <p>Onboard first on the <Link href="/" className="underline">home page</Link>.</p>;
  if (!vaults.length) return <p>Create a vault first on the <Link href="/vaults" className="underline">vaults page</Link>.</p>;

  const rows = vaults.map((v) => ({ v, bps: toBps(pct[v.vaultId] ?? "") }));
  const invalid = rows.some((r) => r.bps === null);
  const splits = rows.filter((r) => (r.bps ?? 0) > 0).map((r) => ({ vaultId: r.v.vaultId, bps: r.bps! }));
  const total = splits.reduce((a, s) => a + s.bps, 0);
  const error = invalid
    ? "Percentages take at most 2 decimals"
    : total > 10_000
      ? "Total is over 100%"
      : splits.length > MAX_SPLITS
        ? `At most ${MAX_SPLITS} splits`
        : null;
  const example = planAllocation(EXAMPLE_PROFIT, 0n, splits.map((s) => s.bps), EXAMPLE_PROFIT);

  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">Settings: profit splits</h1>
      <p className="text-sm">Share of each new realized profit (above your high-water mark) that goes to each vault.</p>
      <table>
        <thead>
          <tr><th>Vault</th><th>%</th><th>Of a $1,000 win</th></tr>
        </thead>
        <tbody>
          {rows.map(({ v }) => {
            const i = splits.findIndex((s) => s.vaultId === v.vaultId);
            return (
              <tr key={v.vaultId}>
                <td>{v.name} <span className="text-xs">({v.mode})</span></td>
                <td><input value={pct[v.vaultId] ?? ""} onChange={(e) => setPct({ ...pct, [v.vaultId]: e.target.value })} size={6} />%</td>
                <td>{i >= 0 ? usd(example.amounts[i]) : "–"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        Total: <strong>{(total / 100).toFixed(2)}%</strong> · stays in your trading account: {((10_000 - Math.min(total, 10_000)) / 100).toFixed(2)}% ({usd(EXAMPLE_PROFIT - example.total)} of a $1,000 win)
      </p>
      {error && <p className="text-red-700">{error}</p>}
      <button className="border px-3" disabled={!!error || busy} onClick={() => setSplits(splits)}>
        Save splits
      </button>
      <TxStatus status={tx} />
    </div>
  );
}
