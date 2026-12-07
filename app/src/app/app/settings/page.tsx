"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Save, SlidersHorizontal } from "lucide-react";
import { useMorrowContext } from "@/hooks/MorrowContext";
import { useMorrowUser, useVaults } from "@/hooks/useMorrow";
import { MAX_SPLITS } from "@/lib/morrow/client";
import { planAllocation } from "@/lib/allocation/math";
import { usd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState, PageHeader } from "@/components/app/kit";
import { ConnectButtons } from "@/components/app/ConnectButtons";
import { PURPOSE } from "@/components/app/purpose";
import TxStatus from "@/components/TxStatus";

const EXAMPLE_PROFIT = 1_000_000_000n; // $1,000
const SEGMENT = ["bg-lime", "bg-white", "bg-[#9aa7ff]", "bg-[#ffb37a]", "bg-[#7ae0c3]", "bg-[#ff8fb1]", "bg-[#c7a6ff]", "bg-[#f5e27a]"];

/** Percent string with up to 2 decimals -> basis points. */
function toBps(s: string): number | null {
  if (s.trim() === "") return 0;
  if (!/^\d+(\.\d{0,2})?$/.test(s.trim())) return null;
  return Math.round(Number(s) * 100);
}

export default function SplitsPage() {
  const { wallet } = useMorrowContext();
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

  if (!wallet)
    return (
      <div>
        <PageHeader title="Splits" description="Choose what share of each new trading profit goes to each vault." />
        <div className="flex flex-col gap-4 rounded-3xl bg-surface-2 p-5 ring-1 ring-line md:flex-row md:items-center">
          <p className="flex-1 text-sm text-white/55">Connect a wallet to choose what share of each win goes to each vault.</p>
          <ConnectButtons size="sm" />
        </div>
      </div>
    );
  if (!config)
    return (
      <EmptyState
        icon={SlidersHorizontal}
        title="Activate MORROW first"
        body="Splits belong to your MORROW profile."
        action={
          <Button variant="primary" asChild>
            <Link href="/app">
              Go to setup <ArrowRight />
            </Link>
          </Button>
        }
      />
    );
  if (!vaults.length)
    return (
      <EmptyState
        icon={SlidersHorizontal}
        title="Create a vault first"
        body="Splits decide how each new profit is shared between your vaults."
        action={
          <Button variant="primary" asChild>
            <Link href="/app/vaults">
              Create a vault <ArrowRight />
            </Link>
          </Button>
        }
      />
    );

  const rows = vaults.map((v) => ({ v, bps: toBps(pct[v.vaultId] ?? "") }));
  const invalid = rows.some((r) => r.bps === null);
  const splits = rows.filter((r) => (r.bps ?? 0) > 0).map((r) => ({ vaultId: r.v.vaultId, bps: r.bps! }));
  const total = splits.reduce((a, s) => a + s.bps, 0);
  const error = invalid ? "Percentages take at most 2 decimals" : total > 10_000 ? "Total is over 100%" : splits.length > MAX_SPLITS ? `At most ${MAX_SPLITS} splits` : null;
  const example = planAllocation(EXAMPLE_PROFIT, 0n, splits.map((s) => s.bps), EXAMPLE_PROFIT);
  const dirty = savedKey !== splits.map((s) => `${s.vaultId}:${s.bps}`).join(",");
  const color = (vaultId: number) => SEGMENT[vaults.findIndex((v) => v.vaultId === vaultId) % SEGMENT.length];

  return (
    <div>
      <PageHeader title="Profit splits" description="The share of each new realized profit, above your high-water mark, that goes to each vault. The rest stays in your trading account." />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Vaults</CardTitle>
            <span className="text-xs text-white/40">0–100% each · up to {MAX_SPLITS} vaults</span>
          </CardHeader>
          <CardContent className="space-y-3">
            {rows.map(({ v, bps }) => {
              const Icon = PURPOSE[v.purpose].icon;
              const i = splits.findIndex((s) => s.vaultId === v.vaultId);
              const value = Number(pct[v.vaultId] || 0);
              return (
                <div key={v.vaultId} className="rounded-2xl p-4 ring-1 ring-line">
                  <div className="flex items-center gap-3">
                    <span className={cn("size-2.5 rounded-full", color(v.vaultId))} />
                    <Icon className="size-4 text-white/60" />
                    <span className="flex-1 text-sm font-medium">{v.name}</span>
                    <div className="relative w-24">
                      <Input
                        value={pct[v.vaultId] ?? ""}
                        onChange={(e) => setPct({ ...pct, [v.vaultId]: e.target.value })}
                        inputMode="decimal"
                        placeholder="0"
                        className={cn("h-9 pr-7 text-right", bps === null && "border-loss/50")}
                        aria-label={`Percent for ${v.name}`}
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-white/40">%</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    step={0.5}
                    value={Math.min(50, isFinite(value) ? value : 0)}
                    onChange={(e) => setPct({ ...pct, [v.vaultId]: e.target.value })}
                    className="mt-4 w-full accent-[#e2f163]"
                    aria-label={`Slider for ${v.name}`}
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-white/35">
                    <span>0%</span>
                    <span>{i >= 0 ? `${usd(example.amounts[i])} of a $1,000 win` : "Not saving to this vault"}</span>
                    <span>50%</span>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>On a $1,000 win</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="font-display text-5xl font-medium tracking-[-0.04em] font-feature-tnum">{usd(example.total)}</div>
              <div className="mt-1 text-sm text-white/45">saved · {usd(EXAMPLE_PROFIT - example.total)} stays in trading</div>
              <div className="mt-6 flex h-3 overflow-hidden rounded-full bg-white/[0.06]">
                {splits.map((s, i) => (
                  <div key={s.vaultId} className={cn("h-full transition-all", color(s.vaultId))} style={{ width: `${Number(example.amounts[i]) / 1e7}%` }} />
                ))}
              </div>
              <ul className="mt-5 space-y-2 text-sm">
                {splits.map((s, i) => (
                  <li key={s.vaultId} className="flex items-center gap-2.5">
                    <span className={cn("size-2 rounded-full", color(s.vaultId))} />
                    <span className="flex-1 text-white/70">{vaults.find((v) => v.vaultId === s.vaultId)?.name}</span>
                    <span className="font-mono text-xs text-white/40">{s.bps / 100}%</span>
                    <span className="w-20 text-right font-feature-tnum">{usd(example.amounts[i])}</span>
                  </li>
                ))}
                <li className="flex items-center gap-2.5 border-t border-white/[0.06] pt-2 text-white/45">
                  <span className="size-2 rounded-full bg-white/15" />
                  <span className="flex-1">Stays in trading</span>
                  <span className="font-mono text-xs">{((10_000 - Math.min(total, 10_000)) / 100).toFixed(2)}%</span>
                  <span className="w-20 text-right font-feature-tnum">{usd(EXAMPLE_PROFIT - example.total)}</span>
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card className="p-6">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-white/50">Total</span>
              <span className={cn("font-display text-2xl font-feature-tnum", total > 10_000 && "text-loss")}>{(total / 100).toFixed(2)}%</span>
            </div>
            {error && <p className="mt-3 text-sm text-loss">{error}</p>}
            <Button variant="primary" size="lg" className="mt-5 w-full" disabled={!!error || busy || !dirty} onClick={() => setSplits(splits)}>
              <Save /> {dirty ? "Save splits" : "Saved"}
            </Button>
            <p className="mt-3 text-xs text-white/35">Changing splits never touches money already in your vaults.</p>
            <TxStatus status={tx} />
          </Card>
        </div>
      </div>
    </div>
  );
}
