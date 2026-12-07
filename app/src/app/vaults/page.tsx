"use client";
import Link from "next/link";
import { useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { useMorrowUser, useVaults } from "@/hooks/useMorrow";
import { useMorrowContext } from "@/hooks/MorrowContext";
import TxStatus from "@/components/TxStatus";
import { VAULT_PURPOSES, WITHDRAWAL_MODES, validateVaultInput, type VaultPurpose, type WithdrawalMode } from "@/lib/morrow/client";
import { fmtDate, shortKey, usd } from "@/lib/format";

export default function Vaults() {
  const { wallet, nowTs } = useMorrowContext();
  const { config } = useMorrowUser();
  const { vaults, createVault, tx, busy } = useVaults();
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState<VaultPurpose>("child");
  const [mode, setMode] = useState<WithdrawalMode>("flexible");
  const [beneficiary, setBeneficiary] = useState("");
  const [unlock, setUnlock] = useState("");
  const [lookup, setLookup] = useState("");

  if (!wallet) return <p>Connect a wallet.</p>;

  let benKey: PublicKey | null = null;
  let benError: string | null = null;
  if (mode === "beneficiary" && beneficiary) {
    try {
      benKey = new PublicKey(beneficiary.trim());
    } catch {
      benError = "Beneficiary is not a valid address";
    }
  }
  const unlockTs = mode === "flexible" ? 0 : unlock ? Math.floor(new Date(`${unlock}T00:00:00Z`).getTime() / 1000) : 0;
  const error = benError ?? validateVaultInput({ name, mode, beneficiary: mode === "beneficiary" ? benKey : null, unlockTs }, nowTs);

  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">Vaults</h1>
      {!config ? (
        <p>
          Onboard first on the <Link href="/" className="underline">home page</Link>.
        </p>
      ) : vaults.length === 0 ? (
        <p>No vaults yet.</p>
      ) : (
        <table>
          <thead>
            <tr><th>Name</th><th>Purpose</th><th>Mode</th><th>Beneficiary</th><th>Unlock</th><th>Balance</th><th>From trading</th><th>Deposited</th><th>Withdrawn</th></tr>
          </thead>
          <tbody>
            {vaults.map((v) => (
              <tr key={v.vaultId}>
                <td><Link className="underline" href={`/vaults/${v.address.toBase58()}`}>{v.name}</Link></td>
                <td>{v.purpose}</td>
                <td>{v.mode}</td>
                <td>{v.beneficiary ? shortKey(v.beneficiary) : "–"}</td>
                <td>{v.unlockTs ? fmtDate(v.unlockTs) : "–"}</td>
                <td>{usd(v.balance)}</td>
                <td>{usd(v.totalFromTrading)}</td>
                <td>{usd(v.totalDeposited)}</td>
                <td>{usd(v.totalWithdrawn)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {config && (
        <section className="border p-3 space-y-1">
          <h2 className="font-bold">Create vault</h2>
          <p><label>Name <input value={name} onChange={(e) => setName(e.target.value)} maxLength={64} /></label> <span className="text-xs">(max 32 bytes)</span></p>
          <p>
            <label>Purpose{" "}
              <select value={purpose} onChange={(e) => setPurpose(e.target.value as VaultPurpose)}>
                {VAULT_PURPOSES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </label>{" "}
            <label>Withdrawal mode{" "}
              <select value={mode} onChange={(e) => setMode(e.target.value as WithdrawalMode)}>
                {WITHDRAWAL_MODES.map((m) => <option key={m}>{m}</option>)}
              </select>
            </label>
          </p>
          {mode === "beneficiary" && (
            <p><label>Beneficiary wallet <input value={beneficiary} onChange={(e) => setBeneficiary(e.target.value)} size={46} /></label></p>
          )}
          {mode !== "flexible" && (
            <p><label>Unlock date (UTC) <input type="date" value={unlock} onChange={(e) => setUnlock(e.target.value)} /></label></p>
          )}
          <p className="text-xs">
            Flexible: owner withdraws any time. Time-locked: owner withdraws after the unlock date. Beneficiary: only the beneficiary, only after
            the unlock date; the owner can never withdraw.
          </p>
          {error && <p className="text-red-700">{error}</p>}
          <button
            className="border px-3"
            disabled={!!error || busy}
            onClick={() => createVault({ name, purpose, mode, beneficiary: mode === "beneficiary" ? benKey : null, unlockTs })}
          >
            Create vault
          </button>
          <TxStatus status={tx} />
        </section>
      )}

      <section className="border p-3">
        <h2 className="font-bold">Open any vault</h2>
        <p className="text-sm">Beneficiaries and family can open a vault by its address to see it, deposit, or withdraw when allowed.</p>
        <input value={lookup} onChange={(e) => setLookup(e.target.value)} size={46} placeholder="vault address" />{" "}
        {lookup && <Link className="underline" href={`/vaults/${lookup.trim()}`}>open</Link>}
      </section>
    </div>
  );
}
