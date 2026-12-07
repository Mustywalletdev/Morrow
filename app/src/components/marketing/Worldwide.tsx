"use client";
import dynamic from "next/dynamic";
import { Eyebrow, Headline } from "./Sections";
import { Reveal } from "./Reveal";
import { LazyVisible } from "@/components/LazyVisible";

const Globe = dynamic(() => import("./Globe"), { ssr: false, loading: () => <div className="aspect-square w-full" /> });

const CHIPS = [
  { l: "child", c: "left-[6%] top-[18%]" },
  { l: "home", c: "right-[8%] top-[12%]" },
  { l: "giving", c: "left-[2%] top-[58%]" },
  { l: "education", c: "right-[2%] top-[48%]" },
  { l: "retirement", c: "left-[22%] bottom-[10%]" },
  { l: "savings", c: "right-[18%] bottom-[16%]" },
];

export function Worldwide() {
  return (
    <section className="relative overflow-hidden py-24 md:py-32">
      <Reveal className="relative z-10 mx-auto max-w-3xl px-6 text-center">
        <Eyebrow className="justify-center">Borderless</Eyebrow>
        <Headline className="mt-5" lead="Family is everywhere." rest="So is Solana." />
        <p className="mx-auto mt-6 max-w-lg text-lg leading-relaxed text-ink/55">
          A vault is an address. Whoever you&apos;re saving for, and whoever wants to chip in, they&apos;re a link away, in any country, at any hour.
        </p>
      </Reveal>
      <div className="relative mx-auto -mt-4 max-w-[760px] px-6">
        <LazyVisible fallback={<div className="aspect-square w-full" />}>
          <Globe />
        </LazyVisible>
        {CHIPS.map((c) => (
          <span key={c.l} className={`absolute rounded-full bg-white/90 px-3 py-1.5 font-mono text-xs text-ink/60 shadow-sm ring-1 ring-black/5 ${c.c}`}>
            {c.l}
          </span>
        ))}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-paper to-transparent" />
      </div>
    </section>
  );
}
