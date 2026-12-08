"use client";
/**
 * Nine tall "tomorrows": one per thing people save for. The open pillar widens; it moves on its own every few seconds
 * until the visitor hovers or taps one. Artwork: /public/brand.
 */
import { useEffect, useRef, useState } from "react";
import { Baby, Briefcase, GraduationCap, HeartHandshake, House, Palmtree, PiggyBank, Plane, Sprout } from "lucide-react";
import { Eyebrow, Headline } from "./Sections";
import { strip, type Strip } from "@/lib/brand";
import { cn } from "@/lib/utils";

const PILLARS: { s: Strip; icon: typeof Baby; name: string; line: string; pct: string }[] = [
  { s: "sunrise", icon: Baby, name: "Maya's future", line: "Beneficiary vault · unlocks on her 18th", pct: "10%" },
  { s: "ember", icon: House, name: "First home", line: "Time-locked until 2031", pct: "10%" },
  { s: "tide", icon: Palmtree, name: "Retirement", line: "Locked for the long run", pct: "5%" },
  { s: "violet", icon: PiggyBank, name: "Rainy day", line: "Flexible · withdraw any time", pct: "5%" },
  { s: "grove", icon: Sprout, name: "Keep growing", line: "Profit that never goes back on the table", pct: "3%" },
  { s: "bloom", icon: HeartHandshake, name: "Giving", line: "For the people and causes you care about", pct: "2%" },
  { s: "roast", icon: Briefcase, name: "Own business", line: "Capital for the café you keep talking about", pct: "5%" },
  { s: "dawn", icon: GraduationCap, name: "Studies", line: "Tuition, saved one good trade at a time", pct: "5%" },
  { s: "moss", icon: Plane, name: "Somewhere new", line: "The trip, paid for by your best week", pct: "2%" },
];

export function Purposes() {
  const [open, setOpen] = useState(0);
  const [paused, setPaused] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (paused || !visible || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setOpen((o) => (o + 1) % PILLARS.length), 3200);
    return () => clearInterval(t);
  }, [paused, visible]);

  return (
    <section id="purposes" className="mx-auto max-w-7xl scroll-mt-24 px-6 pb-16 md:pb-32">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[1fr_1fr] md:items-end">
        <div>
          <Eyebrow>Purpose vaults</Eyebrow>
          <Headline className="mt-5" lead="Every win has somewhere" rest="to go." />
        </div>
        <p className="max-w-md text-lg leading-relaxed text-ink/55 md:ml-auto">
          Name a vault after what it is for. Each one gets its own colour of tomorrow, its own rule, and its own share of every new profit.
        </p>
      </div>

      <div
        ref={ref}
        onMouseLeave={() => setPaused(false)}
        className="mt-12 flex h-[460px] snap-x snap-mandatory gap-2 overflow-x-auto pb-2 [scrollbar-width:none] md:h-[540px] md:overflow-visible md:pb-0"
      >
        {PILLARS.map((p, i) => {
          const on = i === open;
          return (
            <button
              key={p.name}
              type="button"
              aria-pressed={on}
              aria-label={`${p.name}: ${p.line}`}
              onMouseEnter={() => {
                setPaused(true);
                setOpen(i);
              }}
              onFocus={() => setOpen(i)}
              onClick={() => {
                setPaused(true);
                setOpen(i);
              }}
              className={cn(
                "group relative shrink-0 snap-center overflow-hidden rounded-[28px] text-left text-white outline-none ring-1 ring-black/10 transition-[flex-grow,flex-basis,width] duration-700 ease-[cubic-bezier(.2,.8,.2,1)] focus-visible:ring-2 focus-visible:ring-ink",
                "w-[72%] md:w-auto md:min-w-0 md:basis-0",
                on ? "md:grow-[5]" : "md:grow",
              )}
            >
              <img
                src={strip(p.s)}
                alt=""
                loading="lazy"
                decoding="async"
                className={cn("absolute inset-0 size-full object-cover transition-transform duration-[1.4s] ease-out", on ? "scale-100" : "scale-[1.15]")}
              />
              <div className="absolute inset-0 bg-[linear-gradient(to_top,rgb(0_0_0/0.55),transparent_45%)]" />
              {/* Mark sits where the eye lands: the centre of the strip */}
              <span
                className={cn(
                  "absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/12 ring-1 ring-white/30 backdrop-blur-md transition-all duration-700",
                  on ? "size-16" : "size-11",
                )}
              >
                <p.icon className={cn("transition-all duration-700", on ? "size-7" : "size-5")} />
              </span>
              <span
                className={cn(
                  "absolute right-4 top-4 rounded-full bg-white/15 px-2.5 py-1 font-mono text-[11px] ring-1 ring-white/25 backdrop-blur transition-opacity duration-500",
                  on ? "opacity-100" : "opacity-0 md:opacity-0",
                )}
              >
                {p.pct} of wins
              </span>
              <div className="absolute inset-x-0 bottom-0 p-5">
                <div
                  className={cn(
                    "font-display text-2xl font-medium tracking-tight transition-all duration-500",
                    on ? "translate-y-0 opacity-100" : "md:translate-y-2 md:opacity-0",
                  )}
                >
                  {p.name}
                </div>
                <div className={cn("mt-1 max-w-[16rem] text-sm text-white/75 transition-all delay-100 duration-500", on ? "opacity-100" : "md:opacity-0")}>
                  {p.line}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
