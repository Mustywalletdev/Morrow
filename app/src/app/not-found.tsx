import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Wordmark } from "@/components/brand";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-6 text-center">
      <div>
        <Wordmark className="justify-center" />
        <h1 className="mt-10 font-display text-7xl font-medium tracking-[-0.05em]">404</h1>
        <p className="mt-3 text-ink/55">This page doesn&apos;t exist, yet.</p>
        <Button asChild className="mt-8">
          <Link href="/">
            <ArrowLeft /> Back home
          </Link>
        </Button>
      </div>
    </main>
  );
}
