"use client";
import { wide } from "@/lib/brand";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, Check, Coins, Droplets, Gauge, PiggyBank, Plus, Sparkles, TrendingUp, Vault as VaultIcon } from "lucide-react";
import { useMorrowContext } from "@/hooks/MorrowContext";
import { useAllocationPreview, useMorrowUser, useVaults } from "@/hooks/useMorrow";
import { usePerps } from "@/hooks/usePerps";
import { useFaucet } from "@/hooks/useFaucet";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader, Stat } from "@/components/app/kit";
import { ConnectButtons } from "@/components/app/ConnectButtons";
import { MarketStrip } from "@/components/live/MarketStrip";
import { MarketChart } from "@/components/live/MarketChart";
import { ActivityFeed, PulseStats } from "@/components/live/ProtocolPulse";
import { useProtocolStats } from "@/hooks/useLive";
import { VaultRow } from "@/components/app/VaultViews";
import AllocationPrompt from "@/components/AllocationPrompt";
import TxStatus from "@/components/TxStatus";
import { CLUSTER } from "@/lib/config";
import { usd } from "@/lib/format";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

export default function Overview() {
  const { wallet } = useMorrowContext();
  return (
    <div className="space-y-10">
      {wallet ? (
        <Dashboard />
      ) : (
        <GetStarted />
      )}
      <LiveNetwork />
    </div>
  );
}

const PREVIEW_STEPS = [
  { t: "Connect a wallet", d: "A browser wallet on devnet, or an instant test wallet." },
  { t: "Get test SOL and 1,000 dUSDT", d: "Free devnet tokens, one tap each." },
  { t: "Activate MORROW", d: "Records your starting point so only new profit counts." },
  { t: "Create a vault and set your splits", d: "A child, a home, savings: each with its own rule." },
  { t: "Trade, then save in one tap", d: "Close a winning trade and MORROW offers to save your split." },
];

function GetStarted() {
  return (
    <div className="relative overflow-hidden rounded-[28px] bg-surface-2 ring-1 ring-line">
      <img src={wide("dawn")} alt="" decoding="async" className="pointer-events-none absolute inset-0 size-full object-cover opacity-60 [mask-image:linear-gradient(to_right,black,transparent_75%)]" />
      <div className="relative grid grid-cols-1 gap-8 p-6 md:p-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight md:text-4xl">Save from every winning trade.</h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-white/55">
            Everything here runs on Solana devnet with test tokens. Connect a wallet and you can do all of it in about two minutes.
          </p>
          <ConnectButtons className="mt-6" />
        </div>
        <ol className="space-y-2">
          {PREVIEW_STEPS.map((s, i) => (
            <li key={s.t} className="flex gap-3 rounded-2xl bg-white/[0.025] p-3 ring-1 ring-white/[0.06]">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/[0.06] text-xs text-white/60 ring-1 ring-line">{i + 1}</span>
              <span>
                <span className="block text-sm font-medium">{s.t}</span>
                <span className="block text-xs text-white/45">{s.d}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function LiveNetwork() {
  const { morrow } = useMorrowContext();
  const { stats, activity, loading, error } = useProtocolStats(morrow);
  const [symbol, setSymbol] = useState("SOL");
  return (
    <section className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-medium tracking-tight md:text-2xl">Across MORROW</h2>
          <p className="mt-1 text-sm text-white/45">Every account and transaction of the program on {CLUSTER}, refreshed every 30 seconds.</p>
        </div>
        <span className="hidden items-center gap-2 text-xs text-white/40 sm:flex">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-gain opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-gain" />
          </span>
          Live
        </span>
      </div>
      {error && !stats && <div className="rounded-2xl bg-loss/[0.08] p-4 text-sm text-loss ring-1 ring-loss/20">Couldn&apos;t read devnet: {error}</div>}
      <PulseStats stats={stats} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Markets</CardTitle>
            <Button size="sm" variant="quiet" asChild>
              <Link href={`/app/trade?m=${symbol}`}>
                {symbol}-PERP <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <MarketStrip selected={symbol} onSelect={setSymbol} />
            <MarketChart symbol={symbol} height={300} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <Button size="sm" variant="quiet" asChild>
              <Link href="/app/vaults">
                Explore vaults <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <ActivityFeed activity={activity} loading={loading} limit={9} />
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

function Dashboard() {
  const { venue, venueError } = useMorrowContext();
  const { config, loading, onboard, tx, busy } = useMorrowUser();
  const { vaults } = useVaults();
  const { snapshot } = usePerps();
  const { preview } = useAllocationPreview();
  const faucet = useFaucet();
  const [promptHidden, setPromptHidden] = useState(false);

  const vaultTotal = vaults.reduce((a, v) => a + v.balance, 0n);
  const hasSol = (snapshot?.solBalance ?? 0) >= 0.02;
  const hasDusdt = (snapshot?.walletQuote ?? 0n) > 0n || (snapshot?.collateral ?? 0n) > 0n;

  const steps = [
    {
      done: hasSol,
      title: "Get devnet SOL for fees",
      body: snapshot ? `${snapshot.solBalance.toFixed(3)} SOL in this wallet` : "Checking balance…",
      action: (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="subtle" onClick={faucet.airdropSol} disabled={faucet.sol.state === "pending"}>
            <Droplets /> {CLUSTER === "localnet" ? "Fund wallet" : "Airdrop 1 SOL"}
          </Button>
          {CLUSTER === "devnet" && (
            <Button size="sm" variant="quiet" asChild>
              <a href={SITE.solFaucet} target="_blank" rel="noreferrer">
                faucet.solana.com <ArrowUpRight />
              </a>
            </Button>
          )}
        </div>
      ),
    },
    {
      done: hasDusdt,
      title: "Get test dollars (dUSDT)",
      body: snapshot ? `${usd(snapshot.walletQuote)} in wallet · ${usd(snapshot.collateral)} on Velocity` : "Checking balance…",
      action: faucet.canMintDusdt ? (
        <Button size="sm" variant="subtle" onClick={faucet.mintDusdt} disabled={faucet.dusdtBusy || !venue || !hasSol}>
          <Coins /> Get 1,000 dUSDT
        </Button>
      ) : null,
    },
    {
      done: !!config,
      title: "Activate MORROW",
      body: config
        ? `High-water mark ${usd(config.highWaterMark)}`
        : "Records your current Velocity realized PnL as your starting point, and creates your Velocity account if you don't have one.",
      action: !config ? (
        <Button size="sm" variant="primary" disabled={!venue || busy || loading || !hasSol} onClick={onboard}>
          Activate
        </Button>
      ) : null,
    },
    {
      done: (config?.vaultCount ?? 0) > 0,
      title: "Create a purpose vault",
      body: "Child, home, savings… each with its own withdrawal rule.",
      action: config ? (
        <Button size="sm" variant="subtle" asChild>
          <Link href="/app/vaults">
            <Plus /> New vault
          </Link>
        </Button>
      ) : null,
    },
    {
      done: (config?.splits.length ?? 0) > 0,
      title: "Choose your splits",
      body: config?.splits.length ? `${(config.splits.reduce((a, s) => a + s.bps, 0) / 100).toFixed(2)}% of each new profit is saved` : "What share of each win goes to each vault.",
      action: (config?.vaultCount ?? 0) > 0 ? (
        <Button size="sm" variant="subtle" asChild>
          <Link href="/app/settings">Set splits</Link>
        </Button>
      ) : null,
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={config ? "Welcome back" : "Let's get you set up"}
        description={config ? "Your savings, your trading account and anything waiting to be saved." : "Five quick steps on devnet. Everything uses test tokens."}
        actions={
          <Button variant="primary" asChild>
            <Link href="/app/trade">
              Trade <ArrowRight />
            </Link>
          </Button>
        }
      />

      {venueError && <div className="rounded-2xl bg-loss/[0.08] p-4 text-sm text-loss ring-1 ring-loss/20">Velocity: {venueError}</div>}

      {!promptHidden && config && <AllocationPrompt onSkip={() => setPromptHidden(true)} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="In your vaults" value={usd(vaultTotal)} icon={VaultIcon} hint={`${vaults.length} vault${vaults.length === 1 ? "" : "s"}`} loading={loading} />
        <Stat label="Saved from trading" value={config ? usd(config.totalAllocated) : "–"} icon={PiggyBank} tone="lime" hint="All-time, via one-tap saves" loading={loading} />
        <Stat
          label="Realized PnL"
          value={snapshot ? usd(snapshot.realizedPnl) : "–"}
          icon={TrendingUp}
          tone={snapshot && snapshot.realizedPnl < 0n ? "loss" : snapshot && snapshot.realizedPnl > 0n ? "gain" : undefined}
          hint="Cumulative, on Velocity"
          loading={!snapshot}
        />
        <Stat
          label="Ready to save"
          value={preview ? usd(preview.plan.eligible) : "–"}
          icon={Gauge}
          hint={config ? `Above high-water mark ${usd(config.highWaterMark)}` : "Activate MORROW first"}
          loading={!!config && !preview}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.15fr_1fr]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Getting started</CardTitle>
              <div className="mt-1 font-display text-xl">
                {doneCount} of {steps.length} done
              </div>
            </div>
            <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-white/[0.06]">
              <div className="h-full rounded-full bg-lime transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
            </div>
          </CardHeader>
          <CardContent>
            <ol className="space-y-2">
              {steps.map((s, i) => (
                <li key={s.title} className={cn("flex gap-4 rounded-2xl p-3.5 ring-1", s.done ? "bg-transparent ring-line" : "bg-white/[0.025] ring-white/[0.07]")}>
                  <span
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-full text-xs font-medium",
                      s.done ? "bg-lime text-ink" : "bg-white/[0.06] text-white/60 ring-1 ring-line",
                    )}
                  >
                    {s.done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className={cn("text-sm font-medium", s.done && "text-white/60")}>{s.title}</div>
                    <div className="mt-0.5 text-xs text-white/45">{s.body}</div>
                    {!s.done && s.action && <div className="mt-3">{s.action}</div>}
                  </div>
                </li>
              ))}
            </ol>
            {faucet.sol.message && (
              <p className={cn("mt-3 text-xs", faucet.sol.state === "failed" ? "text-loss" : "text-gain")}>{faucet.sol.message}</p>
            )}
            <TxStatus status={faucet.dusdtTx} />
            <TxStatus status={tx} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Your vaults</CardTitle>
              <div className="mt-1 font-display text-xl">{usd(vaultTotal)}</div>
            </div>
            <Button size="sm" variant="quiet" asChild>
              <Link href="/app/vaults">
                All vaults <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {vaults.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-white/45">
                <Sparkles className="mx-auto mb-3 size-5 text-white/30" />
                No vaults yet.
              </div>
            ) : (
              vaults.slice(0, 5).map((v) => <VaultRow key={v.vaultId} vault={v} splitBps={config?.splits.find((s) => s.vaultId === v.vaultId)?.bps} />)
            )}
            {config && config.splits.length > 0 && (
              <div className="flex items-center justify-between pt-2 text-xs text-white/45">
                <span>Each new profit</span>
                <Badge variant="lime">{(config.splits.reduce((a, s) => a + s.bps, 0) / 100).toFixed(2)}% saved</Badge>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
