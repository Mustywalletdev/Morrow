"use client";
import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { LogoMark } from "@/components/brand";

function Boot() {
  return (
    <div className="grid min-h-dvh place-items-center bg-surface">
      <LogoMark tone="light" className="size-10 animate-pulse" />
    </div>
  );
}

// Wallets, the Velocity SDK and localStorage are browser-only: the whole app renders on the client.
const Providers = dynamic(() => import("@/components/Providers"), { ssr: false, loading: Boot });
const AppShell = dynamic(() => import("./AppShell"), { ssr: false, loading: Boot });

export default function AppRoot({ children }: { children: ReactNode }) {
  return (
    <div className="dark min-h-dvh bg-surface text-white [color-scheme:dark]">
      <Providers>
        <AppShell>{children}</AppShell>
      </Providers>
      <Toaster theme="dark" position="bottom-right" toastOptions={{ style: { background: "#151518", border: "1px solid rgb(255 255 255 / 0.08)", borderRadius: 16 } }} />
    </div>
  );
}
