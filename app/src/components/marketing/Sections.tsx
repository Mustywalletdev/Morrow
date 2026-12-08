import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Baby,
  BadgeCheck,
  CalendarClock,
  Check,
  Code,
  Eye,
  GraduationCap,
  HandCoins,
  HeartHandshake,
  House,
  Layers,
  LockKeyhole,
  PiggyBank,
  Scale,
  ShieldCheck,
  Signature,
  SlidersHorizontal,
  TrendingUp,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import { Reveal } from "./Reveal";
import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";
import { wide } from "@/lib/brand";

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-ink/45", className)}>
      <span className="h-px w-6 bg-current" />
      {children}
    </div>
  );
}

/** Two-tone headline: the first phrase in ink, the second in grey. */
export function Headline({ lead, rest, className, as: As = "h2" }: { lead: string; rest?: string; className?: string; as?: "h2" | "h3" }) {
  return (
    <As className={cn("font-display text-4xl font-medium leading-[1.02] tracking-[-0.04em] text-balance md:text-6xl", className)}>
      {lead} {rest && <span className="text-ink/35">{rest}</span>}
    </As>
  );
}

const STACK = ["Solana", "Velocity perps", "Anchor 0.31", "SPL Token", "Pyth oracles", "Open source", "One-tap transactions", "On-chain rules"];

export function BuiltWith() {
  return (
    <section className="relative border-y border-black/5 bg-white/50 py-6">
      <div className="mx-auto flex max-w-6xl items-center gap-8 overflow-hidden px-6">
        <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.18em] text-ink/40">Built with</span>
        <div className="relative flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
          <div className="flex w-max animate-marquee gap-10">
            {[...STACK, ...STACK].map((s, i) => (
              <span key={i} className="flex items-center gap-2 whitespace-nowrap font-display text-lg font-medium tracking-tight text-ink/45">
                <span className="size-1.5 rounded-full bg-ink/25" />
                {s}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const STATS = [
  { v: "1", unit: "signature", d: "Settle, withdraw and split, together or not at all." },
  { v: "3", unit: "vault rules", d: "Flexible, time-locked, or for a beneficiary." },
  { v: "0", unit: "custodians", d: "Vaults are program-owned accounts with on-chain rules." },
  { v: "8", unit: "splits", d: "Up to eight vaults share every new profit." },
];

export function Stats() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-16 md:py-32">
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[28px] bg-black/[0.07] ring-1 ring-black/[0.07] lg:grid-cols-4">
        {STATS.map((s, i) => (
          <Reveal key={s.unit} delay={i * 0.06} className="bg-paper p-5 md:p-7">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-5xl font-medium tracking-[-0.05em] md:text-6xl">{s.v}</span>
              <span className="text-sm text-ink/50">{s.unit}</span>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-ink/55 md:mt-4 md:text-sm">{s.d}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

const STEPS = [
  { icon: Wallet, t: "Connect and onboard", d: "MORROW records your current realized PnL as a high-water mark. Profit from before you joined is never counted." },
  { icon: Layers, t: "Create purpose vaults", d: "A fund for your daughter, a house deposit, a rainy-day pot. Each vault has its own withdrawal rule." },
  { icon: SlidersHorizontal, t: "Choose your splits", d: "Decide what share of each new profit goes where, for example 10% · 10% · 5%. The rest stays in trading." },
  { icon: Zap, t: "Trade, then tap", d: "Close a winning position on Velocity and MORROW offers to save the split. Confirm once and it's done." },
];

export function HowItWorks() {
  return (
    <section id="how" className="mx-auto max-w-6xl scroll-mt-24 px-6 pb-16 md:pb-32">
      <div className="grid grid-cols-1 gap-10 md:grid-cols-[1fr_1.2fr] md:items-end">
        <Reveal>
          <Eyebrow>How it works</Eyebrow>
          <Headline className="mt-5" lead="Save from the wins," rest="not the paycheck." />
        </Reveal>
        <Reveal delay={0.1}>
          <p className="max-w-md text-lg leading-relaxed text-ink/55 md:ml-auto">
            Traders rarely pay themselves. MORROW makes it a reflex: the moment a trade pays off, the people you&apos;re trading for get their share.
          </p>
        </Reveal>
      </div>
      <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <Reveal key={s.t} delay={i * 0.07}>
            <div className="group h-full rounded-[26px] bg-white p-6 shadow-[0_1px_0_rgb(0_0_0/0.03),0_20px_40px_-28px_rgb(0_0_0/0.3)] ring-1 ring-black/5 transition-transform duration-300 hover:-translate-y-1">
              <div className="flex items-center justify-between">
                <span className="grid size-11 place-items-center rounded-2xl bg-paper ring-1 ring-black/5 transition-colors group-hover:bg-lime">
                  <s.icon className="size-5" />
                </span>
                <span className="font-mono text-xs text-ink/30">0{i + 1}</span>
              </div>
              <h3 className="mt-8 font-display text-xl font-medium tracking-tight">{s.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/55">{s.d}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function OneTap() {
  const before = ["Withdraw the profit", "Remember to move it", "Split it by hand", "Hope the habit sticks"];
  const after = [
    { k: "settle_pnl", d: "Realize the closed trade's PnL on Velocity" },
    { k: "withdraw", d: "Take out only the amount being saved" },
    { k: "allocate", d: "Split it across your vaults by your rules" },
  ];
  return (
    <section className="relative overflow-hidden bg-white py-16 md:py-32">
      <div className="pointer-events-none absolute inset-0 bg-dots opacity-50 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
      <div className="relative mx-auto max-w-6xl px-6">
        <Reveal className="max-w-3xl">
          <Eyebrow>One-tap transaction</Eyebrow>
          <Headline className="mt-5" lead="Start with a habit," rest="not a spreadsheet." />
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink/55">
            Saving after a win usually means four manual steps and good intentions. MORROW turns them into a single Solana transaction you approve once.
          </p>
        </Reveal>
        <div className="mt-16 grid grid-cols-1 items-center gap-6 md:grid-cols-[1fr_auto_1.15fr]">
          <Reveal>
            <div className="rounded-[26px] bg-white p-6 opacity-80 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.25)] ring-1 ring-black/5">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-paper ring-1 ring-black/5">
                  <Scale className="size-4 text-ink/50" />
                </span>
                <div>
                  <div className="text-sm font-medium text-ink/40 line-through">manual_savings_plan.xlsx</div>
                  <div className="text-xs text-ink/35">4 steps · often skipped</div>
                </div>
              </div>
              <ul className="mt-6 space-y-3">
                {before.map((b) => (
                  <li key={b} className="flex items-center gap-3 text-sm text-ink/40">
                    <span className="h-2 flex-1 rounded-full bg-black/[0.06]" />
                    <span className="w-40 shrink-0 line-through">{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
          <Reveal delay={0.1} className="flex items-center justify-center md:flex-col">
            <span className="h-px w-10 bg-black/15 md:h-10 md:w-px" />
            <span className="mx-2 my-0 rounded-full bg-paper px-3 py-1.5 font-mono text-[11px] text-ink/55 ring-1 ring-black/8 md:mx-0 md:my-2">one signature</span>
            <span className="h-px w-10 bg-black/15 md:h-10 md:w-px" />
          </Reveal>
          <Reveal delay={0.18}>
            <div className="rounded-[26px] bg-ink p-6 text-white shadow-[0_40px_80px_-30px_rgb(0_0_0/0.6)]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-white/10">
                    <Signature className="size-4 text-lime" />
                  </span>
                  <div>
                    <div className="text-sm font-medium">Save $258.37</div>
                    <div className="text-xs text-white/45">1 transaction · atomic</div>
                  </div>
                </div>
                <span className="rounded-full bg-gain/15 px-2.5 py-1 text-[11px] text-gain ring-1 ring-gain/25">Confirmed</span>
              </div>
              <ol className="mt-6 space-y-2.5">
                {after.map((a, i) => (
                  <li key={a.k} className="flex items-center gap-3 rounded-2xl bg-white/[0.05] p-3 ring-1 ring-white/[0.06]">
                    <span className="grid size-7 place-items-center rounded-full bg-lime text-ink">
                      <Check className="size-3.5" strokeWidth={3} />
                    </span>
                    <div className="min-w-0">
                      <div className="font-mono text-[13px]">
                        <span className="text-white/35">{i + 1}.</span> {a.k}
                      </div>
                      <div className="truncate text-xs text-white/45">{a.d}</div>
                    </div>
                  </li>
                ))}
              </ol>
              <p className="mt-5 text-xs leading-relaxed text-white/40">If any step fails, none of them happen. Your trading account and your vaults never disagree.</p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function VaultTypes() {
  return (
    <section id="vaults" className="mx-auto max-w-6xl scroll-mt-24 px-6 py-16 md:py-32">
      <Reveal className="text-center">
        <Eyebrow className="justify-center">Purpose vaults</Eyebrow>
        <Headline className="mx-auto mt-5 max-w-3xl" lead="Every vault has a reason" rest="and a rule." />
      </Reveal>
      <div className="mt-16 grid grid-cols-1 gap-4 md:grid-cols-6">
        <Reveal className="md:col-span-3">
          <VaultCard
            icon={PiggyBank}
            tag="Flexible"
            title="Personal savings"
            body="Yours, any time. A buffer that grows from your best trades instead of your salary."
            who="Owner"
            when="Any time"
            accent="bg-white"
          />
        </Reveal>
        <Reveal className="md:col-span-3" delay={0.06}>
          <VaultCard
            icon={House}
            tag="Time-locked"
            title="Property"
            body="Locked until the date you choose. Future you can't raid it for one more trade."
            who="Owner"
            when="After the unlock date"
            accent="bg-white"
          />
        </Reveal>
        <Reveal className="md:col-span-4" delay={0.1}>
          <div className="relative h-full overflow-hidden rounded-[28px] bg-ink p-7 text-white md:p-9">
            <img src={wide("sunrise")} alt="" loading="lazy" decoding="async" className="pointer-events-none absolute inset-0 size-full object-cover opacity-90" />
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgb(11_11_12/0.15),rgb(11_11_12/0.55))]" />
            <div className="relative flex h-full flex-col justify-between gap-10">
              <div className="flex items-start justify-between">
                <span className="grid size-12 place-items-center rounded-2xl bg-white/10">
                  <Baby className="size-5" />
                </span>
                <span className="rounded-full bg-lime px-3 py-1 text-xs font-medium text-ink">Beneficiary</span>
              </div>
              <div>
                <h3 className="font-display text-3xl font-medium tracking-tight md:text-4xl">Maya&apos;s Future</h3>
                <p className="mt-3 max-w-md text-white/75">
                  Only Maya can withdraw, and only after her unlock date. Not even you, the owner, can take it back. The program enforces it, not a promise.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3 text-sm">
                {[
                  ["Who", "Beneficiary only"],
                  ["When", "After unlock"],
                  ["Owner", "Never"],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-2xl bg-black/20 p-3 ring-1 ring-white/15 backdrop-blur-md">
                    <div className="font-mono text-[10px] uppercase tracking-widest text-white/40">{k}</div>
                    <div className="mt-1">{v}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
        <Reveal className="md:col-span-2" delay={0.14}>
          <div className="flex h-full flex-col justify-between gap-8 rounded-[28px] bg-lime p-7">
            <span className="grid size-12 place-items-center rounded-2xl bg-ink text-lime">
              <HeartHandshake className="size-5" />
            </span>
            <div>
              <h3 className="font-display text-2xl font-medium tracking-tight">Anyone can add to it</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/65">
                Share a vault link and Grandma can deposit straight into Maya&apos;s fund. Money only leaves under the vault&apos;s rule.
              </p>
            </div>
          </div>
        </Reveal>
      </div>
      <Reveal delay={0.1} className="mt-6 flex flex-wrap justify-center gap-2">
        {[
          [Baby, "Child"],
          [House, "Home"],
          [GraduationCap, "Education"],
          [PiggyBank, "Savings"],
          [HeartHandshake, "Giving"],
          [CalendarClock, "Retirement"],
        ].map(([Icon, l]) => {
          const I = Icon as typeof Baby;
          return (
            <span key={l as string} className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-sm text-ink/60 ring-1 ring-black/5">
              <I className="size-3.5" /> {l as string}
            </span>
          );
        })}
      </Reveal>
    </section>
  );
}

function VaultCard({ icon: Icon, tag, title, body, who, when, accent }: { icon: typeof Baby; tag: string; title: string; body: string; who: string; when: string; accent: string }) {
  return (
    <div className={cn("flex h-full flex-col justify-between gap-10 rounded-[28px] p-7 ring-1 ring-black/5 md:p-9", accent)}>
      <div className="flex items-start justify-between">
        <span className="grid size-12 place-items-center rounded-2xl bg-paper ring-1 ring-black/5">
          <Icon className="size-5" />
        </span>
        <span className="rounded-full bg-paper px-3 py-1 text-xs font-medium text-ink/60 ring-1 ring-black/5">{tag}</span>
      </div>
      <div>
        <h3 className="font-display text-3xl font-medium tracking-tight">{title}</h3>
        <p className="mt-3 max-w-sm text-ink/55">{body}</p>
      </div>
      <div className="flex gap-6 border-t border-black/5 pt-5 text-sm">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-widest text-ink/35">Who withdraws</div>
          <div className="mt-1">{who}</div>
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase tracking-widest text-ink/35">When</div>
          <div className="mt-1">{when}</div>
        </div>
      </div>
    </div>
  );
}

const SECURITY = [
  { icon: Eye, t: "PnL read on-chain", d: "MORROW reads realized profit straight from your own Velocity account and checks its owner, address, size and authority. A forged account is rejected." },
  { icon: TrendingUp, t: "No double counting", d: "Each save raises your high-water mark to the profit it used. The same dollar can't be split twice, and losses must be won back first." },
  { icon: Scale, t: "Bounded transfers", d: "The split can never move more than was withdrawn from Velocity in that same transaction." },
  { icon: LockKeyhole, t: "Program-owned vaults", d: "Funds sit in token accounts owned by the program and leave only through withdraw, under the vault's rule." },
  { icon: Code, t: "Open source", d: "The Anchor program, its tests and this app are public. Every rule here is a line of code you can read." },
  { icon: BadgeCheck, t: "Devnet only", d: "This deployment uses test tokens on Solana devnet. No mainnet program, keys or funds." },
];

export function Security() {
  return (
    <section id="security" className="scroll-mt-24 px-3 md:px-6">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[36px] bg-ink px-6 py-24 text-white md:px-12 md:py-32">
        <div className="pointer-events-none absolute inset-0 bg-dots-dark [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
        <div className="relative mx-auto max-w-6xl">
          <Reveal className="grid grid-cols-1 gap-8 md:grid-cols-2 md:items-end">
            <div>
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-white/45">
                <span className="h-px w-6 bg-current" /> Security model
              </div>
              <h2 className="mt-5 font-display text-4xl font-medium leading-[1.02] tracking-[-0.04em] md:text-6xl">
                Rules in code, <span className="text-white/35">not in fine print.</span>
              </h2>
            </div>
            <p className="max-w-md text-lg leading-relaxed text-white/50 md:ml-auto">
              MORROW never holds your keys and never decides for you. It checks, it splits, and it enforces the rules you set.
            </p>
          </Reveal>
          <div className="mt-16 grid grid-cols-1 gap-px overflow-hidden rounded-[26px] bg-white/[0.07] ring-1 ring-white/[0.07] md:grid-cols-2 lg:grid-cols-3">
            {SECURITY.map((s, i) => (
              <Reveal key={s.t} delay={i * 0.05} className="bg-ink p-7">
                <span className="grid size-11 place-items-center rounded-2xl bg-white/[0.06] ring-1 ring-white/10">
                  <s.icon className="size-5 text-lime" />
                </span>
                <h3 className="mt-6 font-display text-xl font-medium">{s.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/50">{s.d}</p>
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-10 flex flex-wrap items-center gap-3 text-sm text-white/45">
            <ShieldCheck className="size-4 text-gain" />
            Program
            <a
              className="font-mono text-white/70 underline decoration-white/20 underline-offset-4 hover:text-white"
              href={`https://explorer.solana.com/address/${SITE.programId}?cluster=devnet`}
              target="_blank"
              rel="noreferrer"
            >
              {SITE.programId.slice(0, 6)}…{SITE.programId.slice(-6)}
            </a>
            on Solana devnet
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function ForFamilies() {
  const people = [
    { icon: Users, who: "Daniel", role: "Trader · owner", d: "Trades SOL-PERP on Velocity and sets 10% of every win aside for his daughter." },
    { icon: Baby, who: "Maya", role: "Beneficiary", d: "Can withdraw from her fund once it unlocks. Until then she can watch it grow." },
    { icon: HandCoins, who: "Grandma", role: "Contributor", d: "Opens the vault link Daniel shared and adds $50 for Maya's birthday." },
  ];
  return (
    <section className="mx-auto max-w-6xl px-6 py-16 md:py-32">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <Reveal>
          <Eyebrow>For families</Eyebrow>
          <Headline className="mt-5" lead="Built for the people" rest="you're trading for." />
          <p className="mt-6 max-w-md text-lg leading-relaxed text-ink/55">
            A vault isn&apos;t just a balance. It has an owner, maybe a beneficiary, and anyone who loves them can contribute.
          </p>
          <Button asChild className="mt-8 pr-4">
            <Link href="/app/vaults">
              Create a vault <ArrowRight />
            </Link>
          </Button>
        </Reveal>
        <div className="space-y-3">
          {people.map((p, i) => (
            <Reveal key={p.who} delay={i * 0.08}>
              <div className={cn("flex items-start gap-4 rounded-[24px] bg-white p-5 ring-1 ring-black/5", i === 1 && "lg:ml-10", i === 2 && "lg:ml-20")}>
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-paper ring-1 ring-black/5">
                  <p.icon className="size-5" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-lg font-medium">{p.who}</span>
                    <span className="rounded-full bg-paper px-2 py-0.5 font-mono text-[10px] text-ink/50 ring-1 ring-black/5">{p.role}</span>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-ink/55">{p.d}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CTA() {
  return (
    <section className="px-3 pt-24 md:px-6 md:pt-32">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[36px] bg-ink px-6 py-28 text-center text-white md:py-36">
        <img src={wide("dawn")} alt="" loading="lazy" decoding="async" className="pointer-events-none absolute inset-0 size-full object-cover" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_50%_0%,rgb(255_205_150/0.35),transparent)]" />
        <Reveal className="relative">
          <h2 className="mx-auto max-w-2xl font-display text-4xl font-medium leading-[1.02] tracking-[-0.04em] md:text-6xl">Make your next win last longer than the trade.</h2>
          <p className="mx-auto mt-5 max-w-md text-white/75">Connect a wallet, create your first vault and set your splits. It takes about two minutes on devnet.</p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild variant="primary" size="lg" className="pr-4">
              <Link href="/app">
                Launch MORROW <ArrowUpRight />
              </Link>
            </Button>
            <Button asChild variant="subtle" size="lg">
              <a href={SITE.repo} target="_blank" rel="noreferrer">
                Read the code
              </a>
            </Button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
