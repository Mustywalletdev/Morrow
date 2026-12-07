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
import { ConnectGate, EmptyState, PageHeader } from "@/components/app/kit";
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
        <ConnectGate />
      ) : loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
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
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {vaults.map((v) => (
            <VaultCard key={v.vaultId} vault={v} nowTs={nowTs} splitBps={config.splits.find((s) => s.vaultId === v.vaultId)?.bps} />
          ))}
        </div>
      )}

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
