"use client";
import Link from "next/link";
import { useState } from "react";
import { useMorrowContext } from "@/hooks/MorrowContext";
import { useMorrowUser } from "@/hooks/useMorrow";
import { usePerps } from "@/hooks/usePerps";
import TxStatus from "@/components/TxStatus";
import { CLUSTER, RPC_URL } from "@/lib/config";
import { localnet } from "@/lib/localnet";
import { usd } from "@/lib/format";

export default function Home() {
  const { wallet, venue, venueError, refresh } = useMorrowContext();
  const { config, loading, onboard, tx, busy } = useMorrowUser();
  const { snapshot } = usePerps();
  const [funding, setFunding] = useState<string | null>(null);

  if (!wallet) return <p>Connect a wallet to start{CLUSTER === "localnet" ? " (or pick a demo wallet above)" : ""}.</p>;

  const fund = async () => {
    setFunding("Funding…");
    try {
      await localnet.fund(RPC_URL, wallet.publicKey.toBase58(), 10, 20_000);
      setFunding("Funded with 10 SOL and 20,000 dUSDT.");
      refresh();
    } catch (e) {
      setFunding(`Funding failed: ${(e as Error).message}`);
    }
  };

  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">MORROW</h1>
      <p>Turn winning trades into savings for the people you love.</p>

      <section className="border p-3">
        <h2 className="font-bold">Wallet</h2>
        <p>
          SOL: {snapshot ? snapshot.solBalance.toFixed(3) : "…"} · dUSDT in wallet: {snapshot ? usd(snapshot.walletQuote) : "…"}
        </p>
        {CLUSTER === "localnet" ? (
          <p>
            <button className="border px-2" onClick={fund}>
              Fund this wallet (localnet: 10 SOL + 20,000 dUSDT)
            </button>{" "}
            {funding}
          </p>
        ) : (
          <p className="text-sm">Devnet: get SOL from a devnet faucet and dUSDT from Velocity&apos;s devnet faucet.</p>
        )}
      </section>

      <section className="border p-3">
        <h2 className="font-bold">Onboarding</h2>
        {venueError && <p className="text-red-700">Velocity: {venueError}</p>}
        {!venue && !venueError && <p>Connecting to Velocity…</p>}
        {loading ? (
          <p>Loading…</p>
        ) : config ? (
          <>
            <p>
              Onboarded. High-water mark {usd(config.highWaterMark)} · saved so far {usd(config.totalAllocated)} · {config.vaultCount} vault(s) ·{" "}
              {config.splits.length} split(s).
            </p>
            <p>
              Next: <Link href="/vaults" className="underline">create vaults</Link>, <Link href="/settings" className="underline">set splits</Link>,{" "}
              <Link href="/trade" className="underline">trade</Link>.
            </p>
          </>
        ) : (
          <>
            <p>
              Not onboarded. Onboarding {venue && snapshot && !snapshot.hasAccount ? "creates your Velocity account and " : ""}runs <code>init_user</code>: your
              high-water mark starts at your current Velocity realized PnL ({snapshot ? usd(snapshot.realizedPnl) : "…"}), so profit made before MORROW is never
              split. Savings mint: dUSDT ({venue?.quoteMint().toBase58() ?? "…"}).
            </p>
            <button className="border px-3 py-1" disabled={!venue || busy} onClick={onboard}>
              Onboard
            </button>
          </>
        )}
        <TxStatus status={tx} />
      </section>
    </div>
  );
}
