"use client";
/** "Live right now": real usage of the deployed program and live market prices, loaded once scrolled near. */
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LazyVisible } from "@/components/LazyVisible";
import { Eyebrow, Headline } from "./Sections";
import { Reveal } from "./Reveal";

const Placeholder = () => <div className="h-[520px] rounded-[28px] bg-black/[0.03]" />;
const LiveNowData = dynamic(() => import("./LiveNowData"), { ssr: false, loading: Placeholder });

export function LiveNow() {
  return (
    <section id="live" className="mx-auto max-w-6xl scroll-mt-24 px-6 pb-16 md:pb-32">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[1fr_1fr] md:items-end">
        <Reveal>
          <Eyebrow>Live</Eyebrow>
          <Headline className="mt-5" lead="Not a mockup." rest="Real accounts, right now." />
        </Reveal>
        <Reveal>
          <p className="max-w-md text-lg leading-relaxed text-ink/55 md:ml-auto">
            These numbers are read straight from the MORROW program on Solana devnet and from the markets, as you scroll. Every row links to its transaction.
          </p>
          <Button asChild variant="default" className="mt-6 md:ml-auto md:flex md:w-fit">
            <Link href="/app">
              Open the app <ArrowRight />
            </Link>
          </Button>
        </Reveal>
      </div>
      <LazyVisible className="mt-12" fallback={<Placeholder />}>
        <LiveNowData />
      </LazyVisible>
    </section>
  );
}
