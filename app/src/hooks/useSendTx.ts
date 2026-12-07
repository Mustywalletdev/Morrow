"use client";
import { useCallback, useState } from "react";
import { VersionedTransaction, type Transaction } from "@solana/web3.js";
import { useMorrowContext } from "./MorrowContext";
import { programErrorFromLogs, signSendConfirm, TxFailed } from "@/lib/tx";

export type TxState =
  | { state: "idle" }
  | { state: "simulating" | "pending"; label: string }
  | { state: "confirmed"; label: string; signature: string }
  | { state: "failed"; label: string; error: string; signature?: string; logs: string[] };

function readable(e: unknown, logs: string[]): string {
  const code = programErrorFromLogs(logs);
  const msg = (e as Error)?.message ?? String(e);
  if (/User rejected|rejected the request/i.test(msg)) return "You rejected the request in your wallet.";
  if (code) return `${code}${msg && !msg.includes(code) ? ` (${msg.split("\n")[0]})` : ""}`;
  return msg.split("\n")[0];
}

/** Simulate -> sign -> send -> confirm, with a status object for the UI. Refreshes app data on success. */
export function useSendTx() {
  const { connection, wallet, refresh } = useMorrowContext();
  const [status, setStatus] = useState<TxState>({ state: "idle" });

  const send = useCallback(
    async (label: string, build: () => Promise<Transaction>): Promise<string | null> => {
      if (!wallet) {
        setStatus({ state: "failed", label, error: "Connect a wallet first.", logs: [] });
        return null;
      }
      let logs: string[] = [];
      try {
        setStatus({ state: "simulating", label });
        const tx = await build();
        const sim = await connection.simulateTransaction(new VersionedTransaction(tx.compileMessage()), { sigVerify: false, commitment: "confirmed" });
        if (sim.value.err) {
          logs = sim.value.logs ?? [];
          throw new TxFailed(`Simulation failed: ${JSON.stringify(sim.value.err)}`, logs);
        }
        setStatus({ state: "pending", label });
        const signature = await signSendConfirm(connection, wallet, tx);
        setStatus({ state: "confirmed", label, signature });
        refresh();
        return signature;
      } catch (e) {
        if (e instanceof TxFailed) logs = e.logs.length ? e.logs : logs;
        setStatus({ state: "failed", label, error: readable(e, logs), signature: e instanceof TxFailed ? e.signature : undefined, logs });
        return null;
      }
    },
    [connection, wallet, refresh],
  );

  return { status, send, busy: status.state === "simulating" || status.state === "pending", reset: () => setStatus({ state: "idle" }) };
}
