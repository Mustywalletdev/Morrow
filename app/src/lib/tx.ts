import { ComputeBudgetProgram, Connection, Transaction, TransactionInstruction, type PublicKey } from "@solana/web3.js";
import type { WalletLike } from "./perps/types";

export class TxFailed extends Error {
  constructor(message: string, readonly logs: string[] = [], readonly signature?: string) {
    super(message);
  }
}

/** Build a legacy transaction from instructions with a fresh blockhash. */
export async function buildTx(connection: Connection, feePayer: PublicKey, ixs: TransactionInstruction[], computeUnits?: number): Promise<Transaction> {
  const tx = new Transaction();
  if (computeUnits) tx.add(ComputeBudgetProgram.setComputeUnitLimit({ units: computeUnits }));
  tx.add(...ixs);
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.lastValidBlockHeight = lastValidBlockHeight;
  tx.feePayer = feePayer;
  return tx;
}

/** Sign with the wallet, send, confirm. Throws TxFailed with program logs on failure. */
export async function signSendConfirm(connection: Connection, wallet: WalletLike, tx: Transaction, opts: { skipPreflight?: boolean } = {}): Promise<string> {
  const signed = await wallet.signTransaction(tx);
  let sig: string;
  try {
    sig = await connection.sendRawTransaction(signed.serialize(), { skipPreflight: opts.skipPreflight ?? false, preflightCommitment: "confirmed" });
  } catch (e) {
    const err = e as Error & { logs?: string[]; getLogs?: (c: Connection) => Promise<string[]> };
    const logs = err.logs ?? [];
    throw new TxFailed(err.message, logs);
  }
  const res = await connection.confirmTransaction({ signature: sig, blockhash: tx.recentBlockhash!, lastValidBlockHeight: tx.lastValidBlockHeight! }, "confirmed");
  if (res.value.err) {
    const t = await connection.getTransaction(sig, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
    throw new TxFailed(`Transaction failed: ${JSON.stringify(res.value.err)}`, t?.meta?.logMessages ?? [], sig);
  }
  return sig;
}

/** Anchor/Velocity error names from logs, e.g. "BeneficiaryLocked". */
export function programErrorFromLogs(logs: string[]): string | null {
  for (const l of logs) {
    const m = l.match(/Error Code: (\w+)/) || l.match(/Error Message: (.+)/);
    if (m) return m[1];
  }
  return null;
}
