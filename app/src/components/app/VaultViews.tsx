"use client";
import Link from "next/link";
import { useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { ArrowUpRight, Plus } from "lucide-react";
import type { Vault, VaultPurpose, WithdrawalMode } from "@/lib/morrow/client";
import { VAULT_PURPOSES, WITHDRAWAL_MODES, validateVaultInput } from "@/lib/morrow/client";
import { fmtDate, shortKey, usd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { useMorrowContext } from "@/hooks/MorrowContext";
import type { TxState } from "@/hooks/useSendTx";
import TxStatus from "@/components/TxStatus";
import { MODE, PURPOSE } from "./purpose";
import { stripFor, wide } from "@/lib/brand";

export const vaultHref = (v: { address: PublicKey } | string) => `/app/vault?address=${typeof v === "string" ? v : v.address.toBase58()}`;

/** 0..1 of the way from creation to unlock; null when the vault has no lock. */
export function lockProgress(v: Vault, nowTs: number): number | null {
  if (!v.unlockTs || v.mode === "flexible") return null;
  const span = v.unlockTs - v.createdTs;
  if (span <= 0) return 1;
  return Math.min(1, Math.max(0, (nowTs - v.createdTs) / span));
}

export function VaultRow({ vault: v, splitBps }: { vault: Vault; splitBps?: number }) {
  const Icon = PURPOSE[v.purpose].icon;
  return (
    <Link href={vaultHref(v)} className="group flex items-center gap-3 rounded-2xl p-3 ring-1 ring-line transition-colors hover:bg-white/[0.03]">
      <span className="grid size-10 place-items-center rounded-xl bg-white/[0.05] ring-1 ring-line">
        <Icon className="size-4 text-white/75" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 truncate text-sm font-medium">
          {v.name}
          {splitBps ? <span className="rounded-full bg-lime/15 px-1.5 font-mono text-[10px] text-lime">{splitBps / 100}%</span> : null}
        </div>
        <div className="text-xs text-white/40">
          {MODE[v.mode].label}
          {v.unlockTs ? ` · unlocks ${fmtDate(v.unlockTs)}` : ""}
        </div>
      </div>
      <div className="text-right font-feature-tnum text-sm font-medium">{usd(v.balance)}</div>
      <ArrowUpRight className="size-4 text-white/25 transition-colors group-hover:text-white/60" />
    </Link>
  );
}

export function VaultCard({ vault: v, splitBps, nowTs }: { vault: Vault; splitBps?: number; nowTs: number }) {
  const Icon = PURPOSE[v.purpose].icon;
  const ModeIcon = MODE[v.mode].icon;
  const progress = lockProgress(v, nowTs);
  return (
    <Link
      href={vaultHref(v)}
      className="group relative flex flex-col justify-between gap-8 overflow-hidden rounded-[26px] border border-line bg-surface-2 p-6 transition-all hover:-translate-y-0.5 hover:border-white/15 [&>*]:relative"
    >
      <img
        src={wide(stripFor(v.address.toBase58(), v.purpose))}
        alt=""
        loading="lazy"
        decoding="async"
        className="pointer-events-none !absolute inset-x-0 top-0 h-36 w-full object-cover opacity-75 transition-opacity duration-500 [mask-image:linear-gradient(black,transparent)] group-hover:opacity-100"
      />
      <div className="flex items-start justify-between">
        <span className="grid size-12 place-items-center rounded-2xl bg-white text-ink">
          <Icon className="size-5" />
        </span>
        <div className="flex gap-1.5">
          {splitBps ? <Badge variant="lime">{splitBps / 100}% of wins</Badge> : null}
          <Badge>
            <ModeIcon /> {MODE[v.mode].label}
          </Badge>
        </div>
      </div>
      <div>
        <div className="text-sm text-white/50">{v.name}</div>
        <div className="mt-1 font-display text-4xl font-medium tracking-[-0.03em] font-feature-tnum">{usd(v.balance)}</div>
        <div className="mt-2 flex gap-4 text-xs text-white/40">
          <span>{usd(v.totalFromTrading)} from trading</span>
          <span>{usd(v.totalDeposited)} deposited</span>
        </div>
      </div>
      {progress != null ? (
        <div>
          <div className="mb-1.5 flex justify-between text-[11px] text-white/40">
            <span>{progress >= 1 ? "Unlocked" : "Locked"}</span>
            <span>{fmtDate(v.unlockTs)}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
            <div className={cn("h-full rounded-full", progress >= 1 ? "bg-gain" : "bg-white/70")} style={{ width: `${Math.max(2, progress * 100)}%` }} />
          </div>
        </div>
      ) : (
        <div className="text-[11px] text-white/40">Withdraw any time{v.beneficiary ? ` · beneficiary ${shortKey(v.beneficiary)}` : ""}</div>
      )}
    </Link>
  );
}

export function CreateVaultDialog({
  onCreate,
  tx,
  busy,
  disabled,
}: {
  onCreate: (p: { name: string; purpose: VaultPurpose; mode: WithdrawalMode; beneficiary: PublicKey | null; unlockTs: number }) => Promise<string | null>;
  tx: TxState;
  busy: boolean;
  disabled?: boolean;
}) {
  const { nowTs } = useMorrowContext();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState<VaultPurpose>("child");
  const [mode, setMode] = useState<WithdrawalMode>("flexible");
  const [beneficiary, setBeneficiary] = useState("");
  const [unlock, setUnlock] = useState("");
  const [touched, setTouched] = useState(false);

  let benKey: PublicKey | null = null;
  let benError: string | null = null;
  if (mode === "beneficiary" && beneficiary) {
    try {
      benKey = new PublicKey(beneficiary.trim());
    } catch {
      benError = "Beneficiary is not a valid Solana address";
    }
  }
  const unlockTs = mode === "flexible" ? 0 : unlock ? Math.floor(new Date(`${unlock}T00:00:00Z`).getTime() / 1000) : 0;
  const error = benError ?? validateVaultInput({ name, mode, beneficiary: mode === "beneficiary" ? benKey : null, unlockTs }, nowTs);

  const submit = async () => {
    setTouched(true);
    if (error) return;
    const sig = await onCreate({ name, purpose, mode, beneficiary: mode === "beneficiary" ? benKey : null, unlockTs });
    if (sig) {
      setName("");
      setBeneficiary("");
      setUnlock("");
      setTouched(false);
      setTimeout(() => setOpen(false), 900);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="primary" disabled={disabled}>
          <Plus /> New vault
        </Button>
      </DialogTrigger>
      <DialogContent title="New purpose vault" description="The withdrawal rule is fixed when the vault is created.">
        <div className="space-y-5">
          <div>
            <Label htmlFor="vname">Name</Label>
            <Input id="vname" value={name} onChange={(e) => setName(e.target.value)} maxLength={64} placeholder="Maya's Future" autoFocus />
          </div>
          <div>
            <Label>Purpose</Label>
            <div className="grid grid-cols-3 gap-2">
              {VAULT_PURPOSES.map((p) => {
                const I = PURPOSE[p].icon;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPurpose(p)}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-2xl p-3 text-xs ring-1 transition-colors",
                      purpose === p ? "bg-white text-ink ring-white" : "bg-white/[0.03] text-white/60 ring-line hover:bg-white/[0.06]",
                    )}
                  >
                    <I className="size-4" />
                    {PURPOSE[p].label}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <Label>Who can withdraw, and when</Label>
            <div className="space-y-2">
              {WITHDRAWAL_MODES.map((m) => {
                const I = MODE[m].icon;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-2xl p-3.5 text-left ring-1 transition-colors",
                      mode === m ? "bg-white/[0.08] ring-white/30" : "bg-white/[0.02] ring-line hover:bg-white/[0.05]",
                    )}
                  >
                    <span className={cn("grid size-8 shrink-0 place-items-center rounded-xl", mode === m ? "bg-lime text-ink" : "bg-white/[0.05] text-white/60")}>
                      <I className="size-4" />
                    </span>
                    <span>
                      <span className="block text-sm font-medium">{MODE[m].label}</span>
                      <span className="block text-xs text-white/45">{MODE[m].rule}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          {mode === "beneficiary" && (
            <div>
              <Label htmlFor="vben">Beneficiary wallet address</Label>
              <Input id="vben" value={beneficiary} onChange={(e) => setBeneficiary(e.target.value)} placeholder="Solana address" className="font-mono text-xs" />
            </div>
          )}
          {mode !== "flexible" && (
            <div>
              <Label htmlFor="vdate">Unlock date (UTC)</Label>
              <Input id="vdate" type="date" value={unlock} onChange={(e) => setUnlock(e.target.value)} />
            </div>
          )}
          {touched && error && <p className="text-sm text-loss">{error}</p>}
          <Button variant="primary" size="lg" className="w-full" disabled={busy || (touched && !!error)} onClick={submit}>
            Create vault
          </Button>
          <TxStatus status={tx} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
