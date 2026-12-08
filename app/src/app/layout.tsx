import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/outfit";
import "@fontsource-variable/inter";
import "@fontsource-variable/geist-mono";
import "./globals.css";

const TITLE = "MORROW · Save part of every winning trade";
const DESCRIPTION =
  "MORROW turns realized profit on Velocity perps into savings. Close a winning trade, confirm once, and a share moves into purpose vaults with rules enforced on Solana.";

export const metadata: Metadata = {
  metadataBase: new URL("https://morrow.morrow-app.workers.dev"),
  title: { default: TITLE, template: "%s · MORROW" },
  description: DESCRIPTION,
  applicationName: "MORROW",
  keywords: ["Solana", "perpetual futures", "Velocity", "savings", "vaults", "Pyth", "Anchor", "devnet"],
  icons: { icon: "/icon.svg" },
  openGraph: {
    title: TITLE,
    description: "Close a winning trade, confirm once, and part of the profit moves into vaults for your child, your home or your future.",
    type: "website",
    siteName: "MORROW",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "MORROW: turn winning trades into tomorrow" }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: "One tap from every winning trade into purpose vaults with on-chain rules.",
    images: ["/og.png"],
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
