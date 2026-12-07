"use client";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Baby, CalendarClock, Check, HandCoins, House, LockKeyhole, PiggyBank, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ease = [0.22, 1, 0.36, 1] as const;

/** Small white tile floating around the hero, like an object on a desk. */
function Tile({ className, children, delay = 0, rotate = 0 }: { className?: string; children: React.ReactNode; delay?: number; rotate?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      aria-hidden="true"
      initial={reduce ? false : { opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.9, delay: 0.3 + delay, ease }}
      className={cn("absolute hidden lg:block", className)}
    >
      <div
        style={{ rotate: `${rotate}deg`, animationDelay: `${delay * 2}s` }}
        className="animate-float rounded-[22px] bg-gradient-to-b from-white to-[#f3f3f1] p-1 shadow-[0_30px_50px_-20px_rgb(0_0_0/0.25),0_2px_6px_rgb(0_0_0/0.06),inset_0_1px_0_white] ring-1 ring-black/[0.04]"
      >
        {children}
      </div>
    </motion.div>
  );
}

export function Hero() {
  const reduce = useReducedMotion();
  const up = (d: number) => ({
    initial: reduce ? false : { opacity: 0, y: 24 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.8, delay: d, ease },
  });
  return (
    <section className="relative overflow-hidden pt-32 md:pt-40">
      <div className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)]" />
      <div className="pointer-events-none absolute left-1/2 top-24 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-white blur-3xl" />

      {/* Floating objects */}
      <Tile className="left-[8%] top-36" rotate={-8}>
        <div className="grid size-20 place-items-center rounded-[18px] bg-white">
          <div className="relative grid size-12 place-items-center rounded-full bg-ink text-white shadow-inner">
            <Baby className="size-5" />
            <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full bg-lime ring-2 ring-white" />
          </div>
        </div>
      </Tile>
      <Tile className="right-[9%] top-32" rotate={9} delay={0.15}>
        <div className="grid size-24 grid-cols-5 place-items-center gap-1 rounded-[18px] bg-white p-3">
          {Array.from({ length: 25 }).map((_, i) => (
            <span key={i} className={cn("size-1.5 rounded-full", i === 12 ? "bg-ink" : i === 18 ? "bg-lime" : "bg-black/15")} />
          ))}
        </div>
      </Tile>
      <Tile className="left-[17%] top-[23rem]" rotate={6} delay={0.3}>
        <div className="flex size-20 flex-col items-center justify-center rounded-[18px] bg-white">
          <span className="font-display text-3xl font-semibold tracking-tight">10%</span>
          <span className="font-mono text-[9px] uppercase tracking-widest text-ink/40">split</span>
        </div>
      </Tile>
      <Tile className="right-[16%] top-[22rem]" rotate={-6} delay={0.45}>
        <div className="grid size-20 place-items-center rounded-[18px] bg-white">
          <div className="relative">
            <div className="grid size-11 place-items-center rounded-full bg-gradient-to-br from-[#2a2a2e] to-ink text-white shadow-lg">
              <LockKeyhole className="size-5" />
            </div>
            <div className="absolute -bottom-1 -right-3 rounded-full bg-white px-1.5 font-mono text-[9px] shadow ring-1 ring-black/5">2042</div>
          </div>
        </div>
      </Tile>

      <div className="relative mx-auto max-w-4xl px-6 text-center">
        <motion.div {...up(0)} className="mb-7 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-[13px] text-ink/70 shadow-sm ring-1 ring-black/5">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-gain opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-gain" />
          </span>
          Live on Solana devnet
          <span className="text-ink/25">·</span>
          <span className="font-mono text-xs">v0.1</span>
        </motion.div>
        <motion.h1 {...up(0.08)} className="font-display text-[44px] font-medium leading-[0.98] tracking-[-0.045em] text-balance sm:text-6xl md:text-[84px]">
          Turn winning trades into{" "}
          <span className="relative whitespace-nowrap">
            <span className="absolute inset-x-[-0.12em] bottom-[0.06em] top-[0.18em] -z-10 rounded-[0.3em] bg-lime-soft" />
            tomorrow.
          </span>
        </motion.h1>
        <motion.p {...up(0.16)} className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-ink/60 md:text-xl">
          Every time you close a trade in profit, MORROW offers to put part of it aside for your child, your home or your future, in one tap.
        </motion.p>
        <motion.div {...up(0.24)} className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild size="lg" className="pl-5 pr-4">
            <Link href="/app">
              <span className="size-2 rounded-full bg-lime" /> Start saving <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="light">
            <a href="#how">See how it works</a>
          </Button>
        </motion.div>
        <motion.p {...up(0.3)} className="mt-5 text-xs text-ink/40">
          Free to use · Test tokens only · Your keys, your vaults
        </motion.p>
      </div>

      <motion.div
        initial={reduce ? false : { opacity: 0, y: 60 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.1, delay: 0.35, ease }}
        className="relative mx-auto mt-16 max-w-5xl px-4 md:mt-20"
      >
        <ProductMock />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-paper to-transparent" />
      </motion.div>
    </section>
  );
}

const ROWS = [
  { icon: Baby, name: "Maya's Future", rule: "Beneficiary · unlocks 2042", pct: "10%", amount: "$103.35", fill: "w-[78%]" },
  { icon: House, name: "Property", rule: "Time-locked · unlocks 2031", pct: "10%", amount: "$103.35", fill: "w-[46%]" },
  { icon: PiggyBank, name: "Personal savings", rule: "Flexible", pct: "5%", amount: "$51.67", fill: "w-[30%]" },
];

/** The save prompt as it appears in the app, drawn in HTML. */
function ProductMock() {
  return (
    <div className="rounded-[28px] bg-white/70 p-2 shadow-[0_50px_100px_-30px_rgb(0_0_0/0.35)] ring-1 ring-black/5 backdrop-blur">
      <div className="overflow-hidden rounded-[22px] bg-white ring-1 ring-black/5">
        <div className="flex items-center gap-2 border-b border-black/5 px-4 py-3">
          <span className="size-2.5 rounded-full bg-black/10" />
          <span className="size-2.5 rounded-full bg-black/10" />
          <span className="size-2.5 rounded-full bg-black/10" />
          <div className="mx-auto rounded-full bg-black/[0.04] px-4 py-1 font-mono text-[11px] text-ink/45">morrow · trade</div>
        </div>
        <div className="grid gap-0 md:grid-cols-5">
          <div className="border-black/5 p-5 md:col-span-3 md:border-r md:p-7">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 place-items-center rounded-full bg-ink font-mono text-[10px] text-white">SOL</span>
                <div className="text-left">
                  <div className="text-sm font-medium">SOL-PERP · Long 400</div>
                  <div className="text-xs text-ink/45">Position closed</div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-display text-2xl font-medium tracking-tight text-[#15a35a]">+$1,033.50</div>
                <div className="text-xs text-ink/45">realized</div>
              </div>
            </div>
            <svg viewBox="0 0 400 80" className="mt-5 h-20 w-full" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="hg" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#0b0b0c" stopOpacity="0.12" />
                  <stop offset="1" stopColor="#0b0b0c" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M0 62 L40 58 L80 64 L120 50 L160 54 L200 40 L240 44 L280 28 L320 32 L360 16 L400 12 L400 80 L0 80Z" fill="url(#hg)" />
              <path d="M0 62 L40 58 L80 64 L120 50 L160 54 L200 40 L240 44 L280 28 L320 32 L360 16 L400 12" fill="none" stroke="#0b0b0c" strokeWidth="1.5" />
              <circle cx="400" cy="12" r="4" fill="#e2f163" stroke="#0b0b0c" strokeWidth="1.5" />
            </svg>
            <div className="mt-5 space-y-2.5">
              {ROWS.map((r) => (
                <div key={r.name} className="flex items-center gap-3 rounded-2xl bg-black/[0.025] p-3 ring-1 ring-black/[0.04]">
                  <span className="grid size-9 place-items-center rounded-xl bg-white shadow-sm ring-1 ring-black/5">
                    <r.icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1 text-left">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      {r.name} <span className="rounded-full bg-black/5 px-1.5 font-mono text-[10px] text-ink/50">{r.pct}</span>
                    </div>
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-black/5">
                      <div className={cn("h-full rounded-full bg-ink", r.fill)} />
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-feature-tnum text-sm font-medium">{r.amount}</div>
                    <div className="text-[11px] text-ink/40">{r.rule}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative flex flex-col justify-between gap-6 bg-ink p-6 text-white md:col-span-2 md:p-7">
            <div className="pointer-events-none absolute inset-0 bg-dots-dark opacity-60" />
            <div className="relative">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-white/70">
                <Sparkles className="size-3 text-lime" /> New profit above your high-water mark
              </div>
              <div className="mt-5 font-display text-4xl font-medium tracking-tight">Save $258.37?</div>
              <p className="mt-2 text-sm leading-relaxed text-white/55">$775.13 stays in your trading account. Nothing moves until you confirm.</p>
            </div>
            <div className="relative space-y-3">
              <div className="flex flex-wrap gap-1.5 font-mono text-[10px] text-white/60">
                {["settle_pnl", "withdraw", "allocate"].map((s, i) => (
                  <span key={s} className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-2 py-1 ring-1 ring-white/10">
                    <span className="text-white/35">{i + 1}</span>
                    {s}
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <div className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-white text-sm font-medium text-ink">
                  <Check className="size-4" /> Confirm
                </div>
                <div className="flex h-11 items-center justify-center rounded-full px-4 text-sm text-white/60 ring-1 ring-white/15">Skip</div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-white/40">
                <span className="inline-flex items-center gap-1"><HandCoins className="size-3" /> One signature</span>
                <span className="inline-flex items-center gap-1"><CalendarClock className="size-3" /> ~1 second</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
