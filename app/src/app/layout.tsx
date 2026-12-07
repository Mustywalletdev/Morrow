import type { Metadata } from "next";
import type { ReactNode } from "react";
import ClientRoot from "@/components/ClientRoot";
import "./globals.css";

export const metadata: Metadata = { title: "MORROW", description: "Turn winning trades into savings for the people you love." };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ClientRoot>{children}</ClientRoot>
      </body>
    </html>
  );
}
