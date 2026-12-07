import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/outfit";
import "@fontsource-variable/inter";
import "@fontsource-variable/geist-mono";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "MORROW · Turn winning trades into savings", template: "%s · MORROW" },
  description: "MORROW sets aside part of every realized profit on Velocity perps into purpose vaults for the people you love. One tap, on-chain rules, Solana devnet.",
  applicationName: "MORROW",
  icons: { icon: "/icon.svg" },
  openGraph: {
    title: "MORROW · Turn winning trades into savings",
    description: "One tap from every winning trade into purpose vaults with on-chain rules.",
    type: "website",
  },
};

export const viewport: Viewport = { themeColor: "#f5f5f3" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
