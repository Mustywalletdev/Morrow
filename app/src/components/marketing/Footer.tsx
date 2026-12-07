import Link from "next/link";
import { GithubIcon, Wordmark } from "@/components/brand";
import { SITE } from "@/lib/site";

const COLS = [
  {
    h: "Product",
    l: [
      { t: "Dashboard", href: "/app" },
      { t: "Trade", href: "/app/trade" },
      { t: "Vaults", href: "/app/vaults" },
      { t: "Splits", href: "/app/settings" },
    ],
  },
  {
    h: "Learn",
    l: [
      { t: "How it works", href: "/#how" },
      { t: "Vault rules", href: "/#vaults" },
      { t: "Security", href: "/#security" },
      { t: "FAQ", href: "/#faq" },
    ],
  },
  {
    h: "Developers",
    l: [
      { t: "Source code", href: SITE.repo },
      { t: "Program on Explorer", href: `https://explorer.solana.com/address/${SITE.programId}?cluster=devnet` },
      { t: "Velocity", href: SITE.velocity },
      { t: "Devnet SOL faucet", href: SITE.solFaucet },
    ],
  },
];

export function Footer() {
  return (
    <footer className="relative mt-24 overflow-hidden px-3 pb-3 md:mt-32 md:px-6 md:pb-6">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[36px] bg-[#ececea] px-4 pb-[18vw] pt-4 md:px-10 md:pt-10 xl:pb-60">
        <div className="relative z-10 mx-auto max-w-6xl rounded-[28px] bg-white p-7 shadow-[0_30px_60px_-40px_rgb(0_0_0/0.4)] ring-1 ring-black/5 md:p-10">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div>
              <Wordmark />
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink/55">{SITE.tagline} One tap from every winning trade into vaults with rules you choose.</p>
              <div className="mt-5 flex gap-2">
                <a href={SITE.repo} target="_blank" rel="noreferrer" aria-label="GitHub" className="grid size-9 place-items-center rounded-full bg-paper ring-1 ring-black/5 hover:bg-black/5">
                  <GithubIcon />
                </a>
              </div>
            </div>
            {COLS.map((c) => (
              <div key={c.h}>
                <div className="text-sm font-medium">{c.h}</div>
                <ul className="mt-4 space-y-2.5">
                  {c.l.map((l) => (
                    <li key={l.t}>
                      {l.href.startsWith("http") ? (
                        <a href={l.href} target="_blank" rel="noreferrer" className="text-sm text-ink/55 hover:text-ink">
                          {l.t}
                        </a>
                      ) : (
                        <Link href={l.href} className="text-sm text-ink/55 hover:text-ink">
                          {l.t}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-10 flex flex-col gap-3 border-t border-black/5 pt-6 text-xs text-ink/45 md:flex-row md:items-center md:justify-between">
            <span>© {new Date().getFullYear()} MORROW. Open source. Solana devnet, test tokens only.</span>
            <span>Not financial advice. Trading perpetual futures carries risk.</span>
          </div>
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-[-4vw] select-none text-center font-display text-[24vw] font-semibold leading-none tracking-[-0.06em] text-transparent [-webkit-text-stroke:0] xl:text-[340px]"
          style={{ backgroundImage: "linear-gradient(to bottom, rgb(0 0 0 / 0.09), rgb(0 0 0 / 0.0))", WebkitBackgroundClip: "text", backgroundClip: "text" }}
        >
          morrow
        </div>
      </div>
    </footer>
  );
}
