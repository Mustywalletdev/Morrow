import { SiteNav } from "@/components/marketing/SiteNav";
import { Hero } from "@/components/marketing/Hero";
import { BuiltWith, CTA, ForFamilies, HowItWorks, OneTap, Security, Stats, VaultTypes } from "@/components/marketing/Sections";
import { HighWaterMark } from "@/components/marketing/HighWaterMark";
import { Worldwide } from "@/components/marketing/Worldwide";
import { LiveNow } from "@/components/marketing/LiveNow";
import { Purposes } from "@/components/marketing/Purposes";
import { Faq } from "@/components/marketing/Faq";
import { Footer } from "@/components/marketing/Footer";

export default function Landing() {
  return (
    <>
      <SiteNav />
      <main>
        <Hero />
        <BuiltWith />
        <Stats />
        <LiveNow />
        <HowItWorks />
        <Purposes />
        <OneTap />
        <VaultTypes />
        <HighWaterMark />
        <Security />
        <ForFamilies />
        <Worldwide />
        <Faq />
        <CTA />
      </main>
      <Footer />
    </>
  );
}
