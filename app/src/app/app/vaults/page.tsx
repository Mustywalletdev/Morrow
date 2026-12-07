"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { ArrowRight, Search, Vault as VaultIcon } from "lucide-react";
import { useMorrowContext } from "@/hooks/MorrowContext";
import { useMorrowUser, useVaults } from "@/hooks/useMorrow";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, PageHeader } from "@/components/app/kit";
import { ConnectButtons } from "@/components/app/ConnectButtons";
import { useProtocolStats } from "@/hooks/useLive";
import { CreateVaultDialog, VaultCard, vaultHref } from "@/components/app/VaultViews";
import { usd } from "@/lib/format";

export default function VaultsPage() {
  const { wallet, nowTs } = useMorrowContext();
  const { config, loading } = useMorrowUser();
  const { vaults, loading: vLoading, createVault, tx, busy } = useVaults();
  const router = useRouter();
  const [lookup, setLookup] = useState("");
  let lookupOk = false;
  try {
    new PublicKey(lookup.trim());
    lookupOk = lookup.trim().length > 30;
  } catch {}

  const total = vaults.reduce((a, v) => a + v.balance, 0n);

  return (
    <div>
      <PageHeader
        title="Vaults"
        description={wallet ? `${vaults.length} vault${vaults.length === 1 ? "" : "s"} · ${usd(total)} saved in total` : "Purpose vaults with on-chain withdrawal rules."}
        actions={config ? <CreateVaultDialog onCreate={createVault} tx={tx} busy={busy} /> : null}
      />

      {!wallet ? (
        <Card className="flex flex-col gap-4 p-5 md:flex-row md:items-center">
          <p className="flex-1 text-sm text-white/55">Connect a wallet to create your own vaults. Anyone can browse the vaults below.</p>
          <ConnectButtons size="sm" />
        </Card>
      ) : loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-64 rounded-[26px]" />
          ))}
        </div>
      ) : !config ? (
        <EmptyState
          icon={VaultIcon}
          title="Activate MORROW first"
          body="Vaults belong to your MORROW profile. Activating takes one transaction."
          action={
            <Button variant="primary" asChild>
              <Link href="/app">
                Go to setup <ArrowRight />
              </Link>
            </Button>
          }
        />
      ) : vaults.length === 0 && !vLoading ? (
        <EmptyState
          icon={VaultIcon}
          title="Create your first vault"
          body="Give it a purpose (a child, a home, savings) and a rule for who can withdraw and when."
          action={<CreateVaultDialog onCreate={createVault} tx={tx} busy={busy} />}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {vaults.map((v) => (
            <VaultCard key={v.vaultId} vault={v} nowTs={nowTs} splitBps={config.splits.find((s) => s.vaultId === v.vaultId)?.bps} />
          ))}
        </div>
      )}

      <ExploreVaults />

      <Card className="mt-8 flex flex-col gap-4 p-6 md:flex-row md:items-center">
        <div className="flex-1">
          <div className="font-display text-lg">Open any vault</div>
          <p className="mt-1 text-sm text-white/45">Beneficiaries and family can open a vault by its address to see it, deposit, or withdraw when allowed.</p>
        </div>
        <form
          className="flex w-full gap-2 md:w-[460px]"
          onSubmit={(e) => {
            e.preventDefault();
            if (lookupOk) router.push(vaultHref(lookup.trim()));
          }}
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-white/30" />
            <Input value={lookup} onChange={(e) => setLookup(e.target.value)} placeholder="Vault address" className="pl-10 font-mono text-xs" />
          </div>
          <Button type="submit" variant="subtle" className="h-11" disabled={!lookupOk}>
            Open
          </Button>
        </form>
      </Card>
    </div>
  );
}

function ExploreVaults() {
  const { nowTs, morrow } = useMorrowContext();
  const { stats, loading } = useProtocolStats(morrow);
  const [all, setAll] = useState(false);
  const list = [...(stats?.vaults ?? [])].sort((a, b) => (b.balance > a.balance ? 1 : b.balance < a.balance ? -1 : 0));
  return (
    <section className="mt-12">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-medium tracking-tight">Explore every vault</h2>
          <p className="mt-1 text-sm text-white/45">
            {stats ? `${stats.vaults.length} vaults on devnet holding ${usd(stats.totalInVaults)}, read live from the program.` : "Reading the program's vaults…"}
          </p>
        </div>
        {list.length > 6 && (
          <Button size="sm" variant="quiet" onClick={() => setAll(!all)}>
            {all ? "Show fewer" : `Show all ${list.length}`}
          </Button>
        )}
      </div>
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-64 rounded-[26px]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.slice(0, all ? undefined : 6).map((v) => (
            <VaultCard key={v.address.toBase58()} vault={v} nowTs={nowTs} />
          ))}
        </div>
      )}
    </section>
  );
}
