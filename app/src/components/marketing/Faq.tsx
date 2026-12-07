"use client";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Eyebrow, Headline } from "./Sections";
import { Reveal } from "./Reveal";
import { SITE } from "@/lib/site";

const QA: { q: string; a: React.ReactNode }[] = [
  {
    q: "What is MORROW?",
    a: "A savings layer for perpetual-futures traders. It sits next to your Velocity account and, whenever you realize new profit, offers to move a share of it into purpose vaults you've set up: for a child, a home, savings or giving.",
  },
  {
    q: "Does MORROW ever move money without me?",
    a: "No. Every save is a transaction you sign. MORROW shows the exact amount for each vault first; you confirm or skip. Nothing runs in the background.",
  },
  {
    q: "What does \"realized profit\" mean here?",
    a: "Profit from closed positions, after fees and funding, as recorded by Velocity in your own trading account. Open positions don't count. The program reads this figure on-chain, so the app can't inflate it.",
  },
  {
    q: "What happens after a losing trade?",
    a: "Nothing is taken from your vaults. MORROW keeps a high-water mark, so the next prompt appears only once your realized PnL is back above the level you last saved from, and only the part above it is offered.",
  },
  {
    q: "Who can withdraw from a vault?",
    a: "It depends on the vault's rule. Flexible: the owner, any time. Time-locked: the owner, after the unlock date. Beneficiary: only the named beneficiary, after the unlock date. The owner can never withdraw from a beneficiary vault.",
  },
  {
    q: "Can family members contribute?",
    a: "Yes. Anyone can deposit into any vault. Share the vault's link and they can add to it from their own wallet.",
  },
  {
    q: "Is this real money?",
    a: (
      <>
        Not yet. This deployment runs on Solana devnet with test tokens (devnet SOL and Velocity&apos;s test dollar, dUSDT), which the app can fetch for you. Velocity&apos;s
        devnet markets depend on a price feed that is sometimes paused; when it is, the trade page tells you and orders are disabled, while vaults, deposits and
        withdrawals keep working.
      </>
    ),
  },
  {
    q: "Is the code open?",
    a: (
      <>
        Yes. The Anchor program, its test suite and this app are on{" "}
        <a className="underline underline-offset-4" href={SITE.repo} target="_blank" rel="noreferrer">
          GitHub
        </a>
        .
      </>
    ),
  },
];

export function Faq() {
  return (
    <section id="faq" className="mx-auto max-w-6xl scroll-mt-24 px-6 py-16 md:py-32">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[0.8fr_1.2fr]">
        <Reveal>
          <Eyebrow>FAQ</Eyebrow>
          <Headline className="mt-5" lead="Questions," rest="answered." />
          <p className="mt-6 max-w-sm text-ink/55">Still curious? The README in the repository walks through the whole design, including the program&apos;s security model.</p>
        </Reveal>
        <Reveal delay={0.08}>
          <Accordion type="single" collapsible defaultValue="q0" className="border-t border-black/10">
            {QA.map((x, i) => (
              <AccordionItem key={x.q} value={`q${i}`}>
                <AccordionTrigger>{x.q}</AccordionTrigger>
                <AccordionContent>{x.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Reveal>
      </div>
    </section>
  );
}
