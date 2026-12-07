"use client";
/** Live spot prices with 24h change. Data: /api/markets (refreshed every 5s while the tab is visible). */
import { useMarkets } from "@/hooks/useLive";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export const fmtPrice = (p: number | null | undefined) => {
  if (p == null) return "–";
  const d = p >= 1000 ? 0 : 2;
  return `$${p.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: p < 10 ? 4 : d })}`;
};

export function MarketStrip({ selected, onSelect, className }: { selected?: string; onSelect?: (base: string) => void; className?: string }) {
  const { markets, error } = useMarkets();
  if (error && !markets) return <div className={cn("text-xs text-white/40", className)}>Live prices unavailable: {error}</div>;
  return (
    <div className={cn("grid grid-cols-3 gap-2 sm:grid-cols-5", className)}>
      {(markets ?? [null, null, null, null, null]).map((m, i) => {
        if (!m) return <Skeleton key={i} className="h-[68px] rounded-2xl" />;
        const ch = m.change24h ?? null;
        const Tag = onSelect ? "button" : "div";
        return (
          <Tag
            key={m.symbol}
            onClick={onSelect ? () => onSelect(m.base) : undefined}
            className={cn(
              "min-w-0 rounded-2xl px-3 py-3 sm:px-3.5 text-left ring-1 transition-colors",
              selected === m.base ? "bg-white/[0.07] ring-white/20" : "bg-white/[0.02] ring-line",
              onSelect && "hover:bg-white/[0.05]",
            )}
          >
            <div className="flex items-center justify-between gap-2 text-xs text-white/50">
              <span className="font-medium text-white/80">
                {m.base}
                <span className="hidden sm:inline">-PERP</span>
              </span>
              {ch != null && <span className={cn("font-mono", ch >= 0 ? "text-gain" : "text-loss")}>{(ch >= 0 ? "+" : "") + (Math.abs(ch) >= 10 ? ch.toFixed(1) : ch.toFixed(2))}%</span>}
            </div>
            <div className="mt-1 truncate font-mono text-sm font-feature-tnum md:text-base">{fmtPrice(m.price)}</div>
          </Tag>
        );
      })}
    </div>
  );
}
