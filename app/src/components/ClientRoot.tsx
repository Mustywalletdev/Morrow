"use client";
import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import Nav from "./Nav";

// Wallets, the Velocity SDK and localStorage are browser-only.
const Providers = dynamic(() => import("./Providers"), { ssr: false, loading: () => <p className="p-4">Loading…</p> });

export default function ClientRoot({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <Nav />
      <main className="p-4 max-w-4xl">{children}</main>
    </Providers>
  );
}
