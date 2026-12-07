import type { Metadata } from "next";
import type { ReactNode } from "react";
import AppRoot from "@/components/app/AppRoot";

export const metadata: Metadata = { title: "App" };

export default function AppLayout({ children }: { children: ReactNode }) {
  return <AppRoot>{children}</AppRoot>;
}
