"use client";
import { useAllocationPreview, useVaults } from "@/hooks/useMorrow";
import { usd } from "@/lib/format";
import TxStatus from "./TxStatus";

/** "Send $X to <vault>?" — one line per split, Confirm / Skip. Shown when eligible > 0 and splits exist. */
export default function AllocationPrompt({ onSkip }: { onSkip?: () => void }) {
  const { preview, confirm, tx, busy } = useAllocationPreview();
  const { vaults } = useVaults();
  if (tx.state !== "idle" && !preview?.plan.total) return <TxStatus status={tx} />;
  if (!preview || preview.blocked) return null;
  const name = (id: number) => vaults.find((v) => v.vaultId === id)?.name ?? `Vault #${id}`;
  return (
    <section className="border-2 p-3 my-3">
      <h3 className="font-bold">You realized {usd(preview.plan.eligible)} of new profit. Save some of it?</h3>
      <ul>
        {preview.vaultIds.map((id, i) => (
          <li key={id}>
            Send {usd(preview.plan.amounts[i])} to {name(id)}? ({preview.bps[i] / 100}%)
          </li>
        ))}
      </ul>
      <p className="text-sm">
        Stays in your trading account: {usd(preview.keptInTrading)}
        {preview.plan.capped && <> · capped to free collateral {usd(preview.freeCollateral)} (wanted {usd(preview.wanted.total)})</>}
      </p>
      <p className="text-sm">One transaction: settle PnL + withdraw {usd(preview.withdrawAmount)} from Velocity + split into vaults.</p>
      <button className="border px-3 py-1 mr-2" disabled={busy} onClick={confirm}>
        Confirm
      </button>
      <button className="border px-3 py-1" disabled={busy} onClick={onSkip}>
        Skip
      </button>
      <TxStatus status={tx} />
    </section>
  );
}
