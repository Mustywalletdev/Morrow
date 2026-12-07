"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { resolveRpcUrl } from "@/lib/config";
import { LogoMark } from "@/components/brand";
import { MorrowProvider } from "@/hooks/MorrowContext";
import "@/styles/wallet-adapter.css";

export default function Providers({ children }: { children: ReactNode }) {
  // Wallet Standard wallets (Phantom, Solflare, Backpack...) register themselves; no list needed.
  const wallets = useMemo(() => [], []);
  const [endpoint, setEndpoint] = useState<string | null>(null);
  useEffect(() => {
    resolveRpcUrl().then(setEndpoint);
  }, []);
  if (!endpoint)
    return (
      <div className="grid min-h-dvh place-items-center bg-surface">
        <LogoMark tone="light" className="size-10 animate-pulse" />
      </div>
    );
  return (
    <ConnectionProvider endpoint={endpoint} config={{ commitment: "confirmed" }}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          <MorrowProvider>{children}</MorrowProvider>
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
