"use client";
import { Check, Sparkles } from "lucide-react";
import { useAllocationPreview, useVaults } from "@/hooks/useMorrow";
import { usd } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { PURPOSE } from "@/components/app/purpose";
import TxStatus from "./TxStatus";

/** "Send $X to <vault>?": one line per split, Confirm / Skip. Shown when eligible > 0 and splits exist. */
export default function AllocationPrompt({ onSkip }: { onSkip?: () => void }) {
  const { preview, confirm, tx, busy } = useAllocationPreview();
  const { vaults } = useVaults();
  if (tx.state !== "idle" && !preview?.plan.total) return <TxStatus status={tx} />;
  if (!preview || preview.blocked) return null;
  const vault = (id: number) => vaults.find((v) => v.vaultId === id);
  return (
    <section className="relative overflow-hidden rounded-[28px] bg-white p-6 text-ink shadow-[0_30px_80px_-30px_rgb(226_241_99/0.35)] md:p-7">
      <div className="pointer-events-none absolute -right-20 -top-20 size-80 rounded-full bg-[radial-gradient(closest-side,rgb(226_241_99/0.45),transparent)]" />
      <div className="relative">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-ink px-2.5 py-1 text-[11px] text-white">
          <Sparkles className="size-3 text-lime" /> {usd(preview.plan.eligible)} of new realized profit
        </div>
        <h3 className="mt-4 font-display text-3xl font-medium tracking-tight md:text-4xl">Save {usd(preview.plan.total)}?</h3>
        <ul className="mt-5 space-y-2">
          {preview.vaultIds.map((id, i) => {
            const v = vault(id);
            const Icon = v ? PURPOSE[v.purpose].icon : Sparkles;
            return (
              <li key={id} className="flex items-center gap-3 rounded-2xl bg-black/[0.035] p-3">
                <span className="grid size-9 place-items-center rounded-xl bg-white shadow-sm ring-1 ring-black/5">
                  <Icon className="size-4" />
                </span>
                <span className="flex-1 text-sm">
                  Send <strong className="font-semibold">{usd(preview.plan.amounts[i])}</strong> to {v?.name ?? `Vault #${id}`}
                </span>
                <span className="rounded-full bg-black/5 px-2 py-0.5 font-mono text-[11px] text-ink/55">{preview.bps[i] / 100}%</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-sm text-ink/55">
          {usd(preview.keptInTrading)} stays in your trading account.
          {preview.plan.capped && <> Capped to your free collateral of {usd(preview.freeCollateral)} (wanted {usd(preview.wanted.total)}).</>}
        </p>
        <p className="mt-1 text-xs text-ink/40">One transaction: settle PnL, withdraw {usd(preview.withdrawAmount)} from Velocity, split into vaults.</p>
        <div className="mt-6 flex gap-2">
          <Button size="lg" className="flex-1 sm:flex-none" disabled={busy} onClick={confirm}>
            <Check /> Confirm
          </Button>
          <Button size="lg" variant="outline" disabled={busy} onClick={onSkip}>
            Skip
          </Button>
        </div>
        <TxStatus status={tx} className="text-white [&]:bg-ink" />
      </div>
    </section>
  );
}
