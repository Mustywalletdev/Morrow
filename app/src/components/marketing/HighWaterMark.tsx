"use client";
import dynamic from "next/dynamic";
import { Eyebrow, Headline } from "./Sections";
import { Reveal } from "./Reveal";
import { LazyVisible } from "@/components/LazyVisible";

const HwmChart = dynamic(() => import("./HwmChart"), { ssr: false, loading: () => <div className="h-[300px]" /> });

export function HighWaterMark() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-16 md:py-32">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[1fr_1.25fr] lg:items-center">
        <Reveal>
          <Eyebrow>High-water mark</Eyebrow>
          <Headline className="mt-5" lead="Only new profit" rest="ever counts." />
          <p className="mt-6 max-w-md text-lg leading-relaxed text-ink/55">
            MORROW remembers the highest realized PnL it has already split. After a drawdown there&apos;s no prompt until you&apos;re back above it, and then only
            the part above it is offered.
          </p>
          <dl className="mt-8 grid max-w-md grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
              <dt className="flex items-center gap-2 text-xs text-ink/50">
                <span className="h-0.5 w-4 rounded bg-ink" /> Realized PnL
              </dt>
              <dd className="mt-1 text-sm">Read from Velocity</dd>
            </div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
              <dt className="flex items-center gap-2 text-xs text-ink/50">
                <span className="h-0.5 w-4 rounded border-t-2 border-dashed border-[#9aa82a]" /> High-water mark
              </dt>
              <dd className="mt-1 text-sm">Moves up on each save</dd>
            </div>
          </dl>
        </Reveal>
        <Reveal delay={0.1}>
          <div className="rounded-[28px] bg-white p-5 shadow-[0_40px_80px_-40px_rgb(0_0_0/0.35)] ring-1 ring-black/5 md:p-7">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <div className="text-xs text-ink/45">Cumulative realized PnL</div>
                <div className="font-display text-3xl font-medium tracking-tight">$1,500.00</div>
              </div>
              <div className="flex gap-1.5 font-mono text-[10px]">
                <span className="rounded-full bg-lime px-2 py-1">2 saves</span>
                <span className="rounded-full bg-paper px-2 py-1 text-ink/50 ring-1 ring-black/5">1 drawdown</span>
              </div>
            </div>
            <LazyVisible fallback={<div className="h-[300px]" />}>
              <HwmChart />
            </LazyVisible>
            <p className="mt-3 text-xs text-ink/40">Illustration. The dots mark saves; the drawdown on Friday triggers no prompt until PnL passes $1,033 again.</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
