"use client";
import { use, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { useVault, useVaultHistory } from "@/hooks/useMorrow";
import { useMorrowContext } from "@/hooks/MorrowContext";
import TxStatus from "@/components/TxStatus";
import { withdrawBlockReason } from "@/lib/morrow/client";
import { explorerAddress, explorerTx } from "@/lib/config";
import { fmtDate, fmtDateTime, parseUnits, shortKey, usd } from "@/lib/format";

const KIND: Record<string, string> = { allocated: "From trading profit", deposited: "Deposit", withdrawn: "Withdrawal", created: "Vault created" };

export default function VaultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  let valid = true;
  try {
    new PublicKey(id);
  } catch {
    valid = false;
  }
  const address = valid ? id : null;
  const { wallet, nowTs } = useMorrowContext();
  const { vault, loading, deposit, withdraw, tx, busy } = useVault(address);
  const { history } = useVaultHistory(address);
  const [depAmt, setDepAmt] = useState("");
  const [wdAmt, setWdAmt] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);

  if (!valid) return <p>Not a valid vault address.</p>;
  if (loading) return <p>Loading…</p>;
  if (!vault) return <p>No MORROW vault at {id}.</p>;

  const blocked = withdrawBlockReason(vault, wallet?.publicKey ?? null, nowTs);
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

  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">{vault.name}</h1>
      <table>
        <tbody>
          <tr><th>Balance</th><td>{usd(vault.balance)}</td></tr>
          <tr><th>Purpose</th><td>{vault.purpose}</td></tr>
          <tr><th>Withdrawal mode</th><td>{vault.mode}</td></tr>
          <tr><th>Owner</th><td>{vault.owner.toBase58()}</td></tr>
          <tr><th>Beneficiary</th><td>{vault.beneficiary?.toBase58() ?? "–"}</td></tr>
          <tr><th>Unlock date</th><td>{vault.unlockTs ? fmtDate(vault.unlockTs) : "–"}</td></tr>
          <tr><th>Total from trading</th><td>{usd(vault.totalFromTrading)} ({vault.contributionCount} contributions)</td></tr>
          <tr><th>Total deposited</th><td>{usd(vault.totalDeposited)}</td></tr>
          <tr><th>Total withdrawn</th><td>{usd(vault.totalWithdrawn)}</td></tr>
          <tr><th>Created</th><td>{fmtDateTime(vault.createdTs)}</td></tr>
          <tr><th>Address</th><td><a className="underline" href={explorerAddress(vault.address.toBase58())} target="_blank" rel="noreferrer">{vault.address.toBase58()}</a></td></tr>
        </tbody>
      </table>

      <section className="border p-3">
        <h2 className="font-bold">Deposit</h2>
        <p className="text-sm">Anyone can add to this vault (e.g. a grandparent). Funds can only leave under the vault&apos;s withdrawal rules.</p>
        <input value={depAmt} onChange={(e) => setDepAmt(e.target.value)} size={10} /> dUSDT{" "}
        <button className="border px-2" disabled={!wallet || busy} onClick={() => { const a = parse(depAmt); if (a) deposit(a); }}>
          Deposit
        </button>
      </section>

      <section className="border p-3">
        <h2 className="font-bold">Withdraw</h2>
        {blocked ? <p>Withdrawal unavailable: {blocked}</p> : <p className="text-sm">Pays into your own dUSDT account.</p>}
        <input value={wdAmt} onChange={(e) => setWdAmt(e.target.value)} size={10} disabled={!!blocked} /> dUSDT{" "}
        <button className="border px-2" disabled={!!blocked || busy} onClick={() => { const a = parse(wdAmt); if (a) withdraw(a); }}>
          Withdraw
        </button>
      </section>
      {inputError && <p className="text-red-700">{inputError}</p>}
      <TxStatus status={tx} />

      <section className="border p-3">
        <h2 className="font-bold">History</h2>
        {history.length === 0 ? (
          <p>No history yet.</p>
        ) : (
          <table>
            <thead>
              <tr><th>Type</th><th>Amount</th><th>From / by</th><th>Time</th><th>Transaction</th></tr>
            </thead>
            <tbody>
              {history.map((h, i) => (
                <tr key={`${h.signature}-${i}`}>
                  <td>{KIND[h.kind]}</td>
                  <td>{h.kind === "created" ? "–" : usd(h.amount)}</td>
                  <td>{shortKey(h.from)}</td>
                  <td>{fmtDateTime(h.ts)}</td>
                  <td><a className="underline" href={explorerTx(h.signature)} target="_blank" rel="noreferrer">{h.signature.slice(0, 12)}…</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
