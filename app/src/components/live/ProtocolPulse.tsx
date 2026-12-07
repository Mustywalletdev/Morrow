"use client";
/** Live MORROW usage on the current cluster, read straight from the program's accounts and transactions. */
import Link from "next/link";
import { ArrowDownToLine, ArrowUpFromLine, ArrowUpRight, PiggyBank, Sparkles, UserPlus, Users, Vault as VaultIcon } from "lucide-react";
import type { ActivityEntry, ProtocolStats } from "@/lib/morrow/client";
import { explorerTx } from "@/lib/config";
import { shortKey, usd } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function ago(ts: number) {
  const s = Math.max(0, Math.floor(Date.now() / 1000 - ts));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

const KIND = {
  joined: { icon: UserPlus, verb: "activated MORROW" },
  created: { icon: Sparkles, verb: "created a vault" },
  saved: { icon: PiggyBank, verb: "saved trading profit" },
  deposited: { icon: ArrowDownToLine, verb: "deposited" },
  withdrawn: { icon: ArrowUpFromLine, verb: "withdrew" },
} as const;

export function PulseStats({ stats, tone = "dark" }: { stats: ProtocolStats | null; tone?: "dark" | "light" }) {
  const items = [
    { label: "Users", value: stats ? stats.users.toLocaleString("en-US") : null, icon: Users },
    { label: "Vaults", value: stats ? stats.vaults.length.toLocaleString("en-US") : null, icon: VaultIcon },
    { label: "Held in vaults", value: stats ? usd(stats.totalInVaults) : null, icon: ArrowDownToLine },
    { label: "Saved from trading", value: stats ? usd(stats.totalFromTrading) : null, icon: PiggyBank, lime: true },
  ];
  const light = tone === "light";
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((it) => (
        <div key={it.label} className={cn("rounded-3xl p-5 ring-1", light ? "bg-white ring-black/[0.06]" : "bg-surface-2 ring-line")}>
          <div className={cn("flex items-center gap-2 text-xs", light ? "text-ink/50" : "text-white/45")}>
            <it.icon className={cn("size-3.5", it.lime && (light ? "text-ink" : "text-lime"))} /> {it.label}
          </div>
          {it.value == null ? (
            <Skeleton className={cn("mt-3 h-8 w-24", light && "bg-ink/[0.06]")} />
          ) : (
            <div className="mt-2 truncate font-display text-2xl font-medium tracking-tight font-feature-tnum md:text-3xl">{it.value}</div>
          )}
        </div>
      ))}
    </div>
  );
}

export function ActivityFeed({
  activity,
  loading,
  limit = 8,
  tone = "dark",
}: {
  activity: ActivityEntry[];
  loading: boolean;
  limit?: number;
  tone?: "dark" | "light";
}) {
  const light = tone === "light";
  if (loading)
    return (
      <div className="space-y-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className={cn("h-12 rounded-2xl", light && "bg-ink/[0.06]")} />
        ))}
      </div>
    );
  if (!activity.length) return <p className={cn("py-6 text-center text-sm", light ? "text-ink/45" : "text-white/40")}>No activity yet.</p>;
  return (
    <ul className={cn("divide-y", light ? "divide-ink/[0.06]" : "divide-white/[0.06]")}>
      {activity.slice(0, limit).map((a, i) => {
        const k = KIND[a.kind];
        return (
          <li key={a.signature + i} className="flex items-center gap-3 py-3">
            <span
              className={cn(
                "grid size-8 shrink-0 place-items-center rounded-full",
                a.kind === "saved" ? (light ? "bg-lime" : "bg-lime/15 text-lime") : light ? "bg-ink/[0.05]" : "bg-white/[0.05]",
              )}
            >
              <k.icon className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm">
                <span className="font-mono text-xs">{shortKey(a.actor)}</span> <span className={light ? "text-ink/55" : "text-white/50"}>{k.verb}</span>
              </div>
              <div className={cn("mt-0.5 flex items-center gap-1.5 text-xs", light ? "text-ink/45" : "text-white/40")}>
                {a.vault && (
                  <Link
                    href={`/app/vault?address=${a.vault.toBase58()}`}
                    className={cn("truncate font-medium underline-offset-2 hover:underline", light ? "text-ink/80" : "text-white/80")}
                  >
                    {a.vaultName ?? "a vault"}
                  </Link>
                )}
                {a.vault && <span aria-hidden="true">·</span>}
                <a href={explorerTx(a.signature)} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-0.5 hover:underline">
                  {ago(a.ts)} <ArrowUpRight className="size-3" />
                </a>
              </div>
            </div>
            {a.amount != null && (
              <span
                className={cn(
                  "shrink-0 font-mono text-sm font-feature-tnum",
                  a.kind === "withdrawn" ? (light ? "text-ink/60" : "text-white/60") : light ? "text-ink" : "text-gain",
                )}
              >
                {a.kind === "withdrawn" ? "−" : "+"}
                {usd(a.amount)}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
