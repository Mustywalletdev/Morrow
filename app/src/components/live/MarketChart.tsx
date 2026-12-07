"use client";
/** Live OHLC chart (TradingView lightweight-charts, Apache-2.0), loaded on demand. Data: /api/candles. */
import { useEffect, useRef, useState } from "react";
import type { IChartApi, ISeriesApi, UTCTimestamp } from "lightweight-charts";
import { useCandles } from "@/hooks/useLive";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const TFS = [
  { label: "1m", tf: 60 },
  { label: "5m", tf: 300 },
  { label: "15m", tf: 900 },
  { label: "1h", tf: 3600 },
  { label: "6h", tf: 21600 },
  { label: "1D", tf: 86400 },
];

export function MarketChart({ symbol, className, height = 340 }: { symbol: string; className?: string; height?: number }) {
  const [tf, setTf] = useState(900);
  const { candles, error } = useCandles(symbol, tf);
  const el = useRef<HTMLDivElement>(null);
  const chart = useRef<{ api: IChartApi; candles: ISeriesApi<"Candlestick">; volume: ISeriesApi<"Histogram"> } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let disposed = false;
    import("lightweight-charts").then(({ createChart, CandlestickSeries, HistogramSeries, ColorType }) => {
      if (disposed || !el.current) return;
      const api = createChart(el.current, {
        autoSize: true,
        layout: { background: { type: ColorType.Solid, color: "transparent" }, textColor: "rgba(255,255,255,0.45)", fontFamily: "Geist Mono Variable, monospace", fontSize: 11, attributionLogo: false },
        grid: { vertLines: { color: "rgba(255,255,255,0.04)" }, horzLines: { color: "rgba(255,255,255,0.04)" } },
        rightPriceScale: { borderColor: "rgba(255,255,255,0.08)" },
        timeScale: { borderColor: "rgba(255,255,255,0.08)", timeVisible: true, secondsVisible: false },
        crosshair: { vertLine: { color: "rgba(255,255,255,0.2)", labelBackgroundColor: "#1d1d21" }, horzLine: { color: "rgba(255,255,255,0.2)", labelBackgroundColor: "#1d1d21" } },
      });
      const c = api.addSeries(CandlestickSeries, { upColor: "#3ddc84", downColor: "#ff5c5c", borderVisible: false, wickUpColor: "#3ddc84", wickDownColor: "#ff5c5c" });
      const v = api.addSeries(HistogramSeries, { priceFormat: { type: "volume" }, priceScaleId: "", color: "rgba(255,255,255,0.12)", lastValueVisible: false, priceLineVisible: false });
      v.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
      chart.current = { api, candles: c, volume: v };
      setReady(true);
    });
    return () => {
      disposed = true;
      chart.current?.api.remove();
      chart.current = null;
    };
  }, []);

  const lastTf = useRef(tf);
  useEffect(() => {
    if (!ready || !candles || !chart.current) return;
    const t = (x: number) => x as UTCTimestamp;
    chart.current.candles.setData(candles.map((k) => ({ time: t(k.time), open: k.open, high: k.high, low: k.low, close: k.close })));
    chart.current.volume.setData(
      candles.map((k) => ({ time: t(k.time), value: k.volume, color: k.close >= k.open ? "rgba(61,220,132,0.25)" : "rgba(255,92,92,0.25)" })),
    );
    if (lastTf.current !== tf) chart.current.api.timeScale().fitContent();
    lastTf.current = tf;
  }, [candles, ready, tf]);

  return (
    <div className={cn("relative", className)}>
      <div className="mb-3 flex items-center gap-1">
        {TFS.map((x) => (
          <button
            key={x.tf}
            onClick={() => setTf(x.tf)}
            className={cn("h-8 min-w-9 rounded-full px-2.5 font-mono text-[11px] transition-colors", tf === x.tf ? "bg-white/10 text-white" : "text-white/40 hover:text-white/80")}
          >
            {x.label}
          </button>
        ))}
        <span className="ml-auto hidden text-[11px] text-white/30 sm:inline">Spot reference · Coinbase</span>
      </div>
      <div ref={el} style={{ height }} className="w-full" />
      {(!ready || !candles) && !error && <Skeleton className="absolute inset-x-0 bottom-0 rounded-2xl" style={{ height }} />}
      {error && <div className="absolute inset-x-0 bottom-0 grid place-items-center text-sm text-white/40" style={{ height }}>Chart unavailable: {error}</div>}
    </div>
  );
}
