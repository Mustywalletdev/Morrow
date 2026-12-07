"use client";
import type { TxState } from "@/hooks/useSendTx";
import { explorerTx } from "@/lib/config";

export default function TxStatus({ status }: { status: TxState }) {
  if (status.state === "idle") return null;
  return (
    <div className="border p-2 my-2 text-sm" role="status">
      <strong>{status.label}: </strong>
      {status.state === "simulating" && "simulating…"}
      {status.state === "pending" && "waiting for signature / confirmation…"}
      {status.state === "confirmed" && (
        <>
          confirmed.{" "}
          <a className="underline" href={explorerTx(status.signature)} target="_blank" rel="noreferrer">
            {status.signature.slice(0, 16)}…
          </a>
        </>
      )}
      {status.state === "failed" && (
        <>
          <span className="text-red-700">failed: {status.error}</span>
          {status.signature && (
            <>
              {" "}
              <a className="underline" href={explorerTx(status.signature)} target="_blank" rel="noreferrer">
                transaction
              </a>
            </>
          )}
          {status.logs.length > 0 && (
            <details>
              <summary>program logs</summary>
              <pre className="text-xs overflow-x-auto">{status.logs.join("\n")}</pre>
            </details>
          )}
        </>
      )}
    </div>
  );
}
