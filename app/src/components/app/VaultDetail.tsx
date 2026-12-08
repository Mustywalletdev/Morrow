"use client";
import Link from "next/link";
import { stripFor, wide } from "@/lib/brand";
import { useMemo, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { ArrowDownToLine, ArrowLeft, ArrowUpFromLine, ArrowUpRight, Copy, LockKeyhole, Share2, Sparkles } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { useMorrowContext } from "@/hooks/MorrowContext";
import { useVault, useVaultHistory } from "@/hooks/useMorrow";
import { withdrawBlockReason, type HistoryEntry } from "@/lib/morrow/client";
import { explorerAddress, explorerTx } from "@/lib/config";
import { fmtDate, fmtDateTime, parseUnits, shortKey, usd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "./kit";
import { MODE, PURPOSE } from "./purpose";
import { lockProgress } from "./VaultViews";
import TxStatus from "@/components/TxStatus";

const KIND: Record<HistoryEntry["kind"], { label: string; sign: 1 | -1 | 0; icon: typeof Sparkles }> = {
  allocated: { label: "From trading profit", sign: 1, icon: Sparkles },
  deposited: { label: "Deposit", sign: 1, icon: ArrowDownToLine },
  withdrawn: { label: "Withdrawal", sign: -1, icon: ArrowUpFromLine },
  created: { label: "Vault created", sign: 0, icon: LockKeyhole },
};

export default function VaultDetail({ address }: { address: string }) {
  let valid = true;
  try {
    new PublicKey(address);
  } catch {
    valid = false;
  }
  if (!valid || !address) {
    return <EmptyState icon={LockKeyhole} title="Not a vault address" body="Check the link you were given, or open a vault from the Vaults page." action={<BackButton />} />;
  }
  return <Detail address={address} />;
}

function BackButton() {
  return (
    <Button variant="subtle" asChild>
      <Link href="/app/vaults">
        <ArrowLeft /> All vaults
      </Link>
    </Button>
  );
}

function Detail({ address }: { address: string }) {
  const { wallet, nowTs } = useMorrowContext();
  const { vault, loading, deposit, withdraw, tx, busy } = useVault(address);
  const { history } = useVaultHistory(address);
  const [depAmt, setDepAmt] = useState("");
  const [wdAmt, setWdAmt] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);

  // Balance after each event, plus a point for now so the last step reaches the present.
  const series = useMemo(() => {
    let bal = 0;
    const pts = [...history]
      .sort((a, b) => a.ts - b.ts)
      .map((h) => {
        bal += (KIND[h.kind].sign * Number(h.amount)) / 1e6;
        return { ts: h.ts, balance: Math.round(bal * 100) / 100 };
      });
    if (pts.length) pts.push({ ts: Math.max(nowTs, pts[pts.length - 1].ts + 1), balance: pts[pts.length - 1].balance });
    return pts;
  }, [history, nowTs]);

  if (loading) return <Skeleton className="h-[480px] rounded-[28px]" />;
  if (!vault) return <EmptyState icon={LockKeyhole} title="No MORROW vault here" body={`Nothing found at ${shortKey(address)} on this network.`} action={<BackButton />} />;

  const Icon = PURPOSE[vault.purpose].icon;
  const ModeIcon = MODE[vault.mode].icon;
  const blocked = withdrawBlockReason(vault, wallet?.publicKey ?? null, nowTs);
  const progress = lockProgress(vault, nowTs);
  const isOwner = wallet?.publicKey.equals(vault.owner);
  const isBeneficiary = vault.beneficiary && wallet?.publicKey.equals(vault.beneficiary);
  const parse = (s: string) => {
    try {
      setInputError(null);
      const v = parseUnits(s, 6);
      if (v <= 0n) throw new Error("Amount must be positive");
      return v;
    } catch (e) {
      setInputError((e as Error).message);
      return null;
    }
  };
  const share = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success("Vault link copied", { description: "Anyone with the link can view and deposit." });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <Link href="/app/vaults" className="inline-flex items-center gap-1.5 text-sm text-white/50 hover:text-white">
          <ArrowLeft className="size-4" /> Vaults
        </Link>
        <div className="flex gap-2">
          <Button variant="subtle" size="sm" onClick={share}>
            <Share2 /> Share link
          </Button>
          <Button variant="quiet" size="sm" asChild>
            <a href={explorerAddress(vault.address.toBase58())} target="_blank" rel="noreferrer">
              Explorer <ArrowUpRight />
            </a>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card className="relative overflow-hidden">
          <img
            src={wide(stripFor(vault.address.toBase58(), vault.purpose))}
            alt=""
            decoding="async"
            className="pointer-events-none absolute inset-x-0 top-0 h-56 w-full object-cover opacity-80 [mask-image:linear-gradient(black_30%,transparent)]"
          />
          <div className="relative p-6 md:p-8">
            <div className="flex flex-wrap items-center gap-3">
              <span className="grid size-12 place-items-center rounded-2xl bg-white text-ink">
                <Icon className="size-5" />
              </span>
              <div>
                <h2 className="font-display text-2xl font-medium tracking-tight">{vault.name}</h2>
                <div className="mt-0.5 flex flex-wrap gap-1.5">
                  <Badge>
                    <ModeIcon /> {MODE[vault.mode].label}
                  </Badge>
                  <Badge>{PURPOSE[vault.purpose].label}</Badge>
                  {isOwner && <Badge variant="lime">You own this</Badge>}
                  {isBeneficiary && <Badge variant="gain">You&apos;re the beneficiary</Badge>}
                </div>
              </div>
            </div>
            <div className="mt-8 text-sm text-white/45">Balance</div>
            <div className="font-display text-6xl font-medium tracking-[-0.04em] font-feature-tnum">{usd(vault.balance)}</div>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-white/45">
              <span>
                {usd(vault.totalFromTrading)} from trading
              </span>
              <span>
                {vault.contributionCount} contribution{vault.contributionCount === 1 ? "" : "s"}
              </span>
              <span>{usd(vault.totalDeposited)} deposited</span>
              <span>{usd(vault.totalWithdrawn)} withdrawn</span>
            </div>
          </div>
          <div className="h-48 px-2">
            {series.length > 1 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="vb" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0" stopColor="#e2f163" stopOpacity={0.35} />
                      <stop offset="1" stopColor="#e2f163" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="ts" type="number" scale="time" domain={["dataMin", "dataMax"]} hide />
                  <YAxis hide domain={[0, "auto"]} />
                  <Tooltip
                    cursor={{ stroke: "rgb(255 255 255 / 0.2)" }}
                    contentStyle={{ background: "#0e0e10", border: "1px solid rgb(255 255 255 / 0.1)", borderRadius: 12, fontSize: 12 }}
                    labelStyle={{ color: "rgb(255 255 255 / 0.5)" }}
                    labelFormatter={(ts) => fmtDateTime(Number(ts))}
                    formatter={(v) => [`$${Number(v).toLocaleString("en-US", { minimumFractionDigits: 2 })}`, "Balance"]}
                  />
                  <Area type="stepAfter" dataKey="balance" stroke="#e2f163" strokeWidth={2} fill="url(#vb)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="bg-dots-dark h-full rounded-t-2xl" />
            )}
          </div>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardContent className="pt-5">
              <Tabs defaultValue="deposit">
                <TabsList className="w-full">
                  <TabsTrigger value="deposit" className="flex-1">
                    Deposit
                  </TabsTrigger>
                  <TabsTrigger value="withdraw" className="flex-1">
                    Withdraw
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="deposit" className="mt-5">
                  <p className="mb-3 text-sm text-white/50">Anyone can add to this vault. It can only leave under the vault&apos;s rule.</p>
                  <AmountField value={depAmt} onChange={setDepAmt} />
                  <Button
                    variant="primary"
                    size="lg"
                    className="mt-3 w-full"
                    disabled={!wallet || busy}
                    onClick={() => {
                      const a = parse(depAmt);
                      if (a) deposit(a);
                    }}
                  >
                    <ArrowDownToLine /> Deposit dUSDT
                  </Button>
                </TabsContent>
                <TabsContent value="withdraw" className="mt-5">
                  {blocked ? (
                    <div className="mb-3 flex items-start gap-2 rounded-2xl bg-white/[0.03] p-3 text-sm text-white/60 ring-1 ring-line">
                      <LockKeyhole className="mt-0.5 size-4 shrink-0" /> {blocked}
                    </div>
                  ) : (
                    <p className="mb-3 text-sm text-white/50">Pays out to your own dUSDT account.</p>
                  )}
                  <AmountField value={wdAmt} onChange={setWdAmt} disabled={!!blocked} max={vault.balance} />
                  <Button
                    variant="primary"
                    size="lg"
                    className="mt-3 w-full"
                    disabled={!!blocked || busy}
                    onClick={() => {
                      const a = parse(wdAmt);
                      if (a) withdraw(a);
                    }}
                  >
                    <ArrowUpFromLine /> Withdraw
                  </Button>
                </TabsContent>
              </Tabs>
              {inputError && <p className="mt-3 text-sm text-loss">{inputError}</p>}
              <TxStatus status={tx} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Rules</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-white/70">{MODE[vault.mode].rule}</p>
              {progress != null && (
                <div>
                  <div className="mb-1.5 flex justify-between text-xs text-white/45">
                    <span>{progress >= 1 ? "Unlocked" : `${Math.round(progress * 100)}% of the way`}</span>
                    <span>{fmtDate(vault.unlockTs)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div className={cn("h-full rounded-full", progress >= 1 ? "bg-gain" : "bg-lime")} style={{ width: `${Math.max(2, progress * 100)}%` }} />
                  </div>
                </div>
              )}
              <dl className="divide-y divide-white/[0.06] rounded-2xl ring-1 ring-line">
                <Row k="Owner" v={<AddressLink a={vault.owner} />} />
                {vault.beneficiary && <Row k="Beneficiary" v={<AddressLink a={vault.beneficiary} />} />}
                <Row k="Created" v={fmtDateTime(vault.createdTs)} />
                <Row k="Vault" v={<AddressLink a={vault.address} />} />
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>History</CardTitle>
        </CardHeader>
        <CardContent className="pt-2">
          {history.length === 0 ? (
            <p className="py-6 text-center text-sm text-white/40">No activity yet.</p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {history.map((h, i) => {
                const k = KIND[h.kind];
                return (
                  <div key={`${h.signature}-${i}`} className="flex items-center gap-3 py-3">
                    <span
                      className={cn(
                        "grid size-9 place-items-center rounded-xl ring-1",
                        h.kind === "allocated" ? "bg-lime/10 text-lime ring-lime/20" : "bg-white/[0.04] text-white/60 ring-line",
                      )}
                    >
                      <k.icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm">{k.label}</div>
                      <div className="text-xs text-white/40">
                        {fmtDateTime(h.ts)} · by {shortKey(h.from)}
                      </div>
                    </div>
                    <div className={cn("text-right font-feature-tnum text-sm font-medium", k.sign > 0 && "text-gain", k.sign < 0 && "text-white/80")}>
                      {k.sign === 0 ? "" : `${k.sign > 0 ? "+" : "−"}${usd(h.amount)}`}
                    </div>
                    <a href={explorerTx(h.signature)} target="_blank" rel="noreferrer" className="text-white/30 hover:text-white" aria-label="View transaction">
                      <ArrowUpRight className="size-4" />
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function AmountField({ value, onChange, disabled, max }: { value: string; onChange: (v: string) => void; disabled?: boolean; max?: bigint }) {
  return (
    <div className="relative">
      <Input value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} inputMode="decimal" placeholder="0.00" className="h-14 pr-24 text-lg" />
      <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-2">
        {max != null && max > 0n && !disabled && (
          <button type="button" className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[11px] text-white/70 hover:bg-white/15" onClick={() => onChange((Number(max) / 1e6).toFixed(2))}>
            Max
          </button>
        )}
        <span className="text-sm text-white/40">dUSDT</span>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-2.5">
      <dt className="text-white/45">{k}</dt>
      <dd className="text-right">{v}</dd>
    </div>
  );
}

function AddressLink({ a }: { a: PublicKey }) {
  const s = a.toBase58();
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-xs">
      <a href={explorerAddress(s)} target="_blank" rel="noreferrer" className="hover:underline">
        {shortKey(s)}
      </a>
      <button
        aria-label="Copy"
        className="text-white/30 hover:text-white"
        onClick={() => {
          navigator.clipboard.writeText(s);
          toast.success("Copied");
        }}
      >
        <Copy className="size-3" />
      </button>
    </span>
  );
}
