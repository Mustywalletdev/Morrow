"use client";
import { useEffect, useRef } from "react";
import { ArrowUpRight, CircleCheck, LoaderCircle, TriangleExclamationPoint } from "lucide-react";
import { toast } from "sonner";
import type { TxState } from "@/hooks/useSendTx";
import { explorerTx } from "@/lib/config";
import { cn } from "@/lib/utils";

/** Inline transaction status, plus a toast when it settles. */
export default function TxStatus({ status, className }: { status: TxState; className?: string }) {
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (status.state === "confirmed" && last.current !== status.signature) {
      last.current = status.signature;
      toast.success(status.label, {
        description: "Confirmed on-chain",
        action: { label: "View", onClick: () => window.open(explorerTx(status.signature), "_blank", "noopener") },
      });
    }
    if (status.state === "failed" && last.current !== `f:${status.label}:${status.error}`) {
      last.current = `f:${status.label}:${status.error}`;
      toast.error(status.label, { description: status.error });
    }
  }, [status]);

  if (status.state === "idle") return null;
  const busy = status.state === "simulating" || status.state === "pending";
  return (
    <div
      role="status"
      className={cn(
        "mt-4 rounded-2xl p-3.5 text-sm ring-1",
        busy && "bg-white/[0.03] ring-line",
        status.state === "confirmed" && "bg-gain/[0.07] ring-gain/20",
        status.state === "failed" && "bg-loss/[0.07] ring-loss/20",
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        {busy && <LoaderCircle className="mt-0.5 size-4 shrink-0 animate-spin text-white/60" />}
        {status.state === "confirmed" && <CircleCheck className="mt-0.5 size-4 shrink-0 text-gain" />}
        {status.state === "failed" && <TriangleExclamationPoint className="mt-0.5 size-4 shrink-0 text-loss" />}
        <div className="min-w-0 flex-1">
          <div className="font-medium">
            {status.label}
            <span className="font-normal text-white/50">
              {status.state === "simulating" && " · simulating…"}
              {status.state === "pending" && " · approve in your wallet, then confirming…"}
              {status.state === "confirmed" && " · confirmed"}
            </span>
          </div>
          {status.state === "failed" && <div className="mt-1 break-words text-loss/90">{status.error}</div>}
          {(status.state === "confirmed" || (status.state === "failed" && status.signature)) && (
            <a
              className="mt-1 inline-flex items-center gap-1 font-mono text-xs text-white/50 hover:text-white"
              href={explorerTx(status.signature!)}
              target="_blank"
              rel="noreferrer"
            >
              {status.signature!.slice(0, 20)}… <ArrowUpRight className="size-3" />
            </a>
          )}
          {status.state === "failed" && status.logs.length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer text-xs text-white/40 hover:text-white/70">Program logs</summary>
              <pre className="mt-2 max-h-60 overflow-auto rounded-xl bg-black/40 p-3 font-mono text-[11px] leading-relaxed text-white/60">{status.logs.join("\n")}</pre>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}
