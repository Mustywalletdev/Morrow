"use client";
import { useProtocolStats, useMarkets } from "@/hooks/useLive";
import { ActivityFeed, PulseStats } from "@/components/live/ProtocolPulse";
import { fmtPrice } from "@/components/live/MarketStrip";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function Dot() {
  return (
    <span className="relative flex size-2">
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-gain opacity-60" />
      <span className="relative inline-flex size-2 rounded-full bg-gain" />
    </span>
  );
}

export default function LiveNowData() {
  const { stats, activity, loading, error } = useProtocolStats();
  const { markets } = useMarkets();
  return (
    <div className="space-y-4">
      {error && !stats ? <p className="text-sm text-ink/50">Couldn&apos;t reach devnet right now ({error}).</p> : <PulseStats stats={stats} tone="light" />}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.5fr]">
        <div className="rounded-[28px] bg-ink p-6 text-white">
          <div className="flex items-center justify-between text-xs text-white/50">
            <span className="font-mono uppercase tracking-[0.18em]">Markets</span>
            <span className="flex items-center gap-2">
              <Dot /> every 5s
            </span>
          </div>
          <ul className="mt-4 divide-y divide-white/[0.07]">
            {(markets ?? [null, null, null]).map((m, i) =>
              m ? (
                <li key={m.symbol} className="flex items-center gap-3 py-3.5">
                  <span className="grid size-9 place-items-center rounded-full bg-white font-mono text-[10px] font-semibold text-ink">{m.base}</span>
                  <span className="flex-1 text-sm">{m.symbol}</span>
                  <span className="font-mono text-base font-feature-tnum">{fmtPrice(m.price)}</span>
                  {m.change24h != null && (
                    <span className={cn("w-16 text-right font-mono text-xs", m.change24h >= 0 ? "text-gain" : "text-loss")}>
                      {(m.change24h >= 0 ? "+" : "") + m.change24h.toFixed(2)}%
                    </span>
                  )}
                </li>
              ) : (
                <li key={i} className="py-3.5">
                  <Skeleton className="h-9" />
                </li>
              ),
            )}
          </ul>
          <p className="mt-4 text-[11px] leading-relaxed text-white/35">Spot reference prices. Trades on Velocity devnet settle against Pyth prices posted on-chain.</p>
        </div>
        <div className="rounded-[28px] bg-white p-6 ring-1 ring-black/[0.06]">
          <div className="flex items-center justify-between text-xs text-ink/50">
            <span className="font-mono uppercase tracking-[0.18em]">Recent activity</span>
            <span className="flex items-center gap-2">
              <Dot /> devnet
            </span>
          </div>
          <div className="mt-2">
            <ActivityFeed activity={activity} loading={loading} limit={7} tone="light" />
          </div>
        </div>
      </div>
    </div>
  );
}
