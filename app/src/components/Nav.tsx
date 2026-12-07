"use client";
import Link from "next/link";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useWallet } from "@solana/wallet-adapter-react";
import { CLUSTER, RPC_URL } from "@/lib/config";
import { useMorrowContext } from "@/hooks/MorrowContext";
import { DEV_WALLET_NAMES, resetDevWallets, type DevWalletName } from "@/lib/devWallets";
import { shortKey } from "@/lib/format";

export default function Nav() {
  const { wallet, devWalletName, setDevWalletName, localnetInfo } = useMorrowContext();
  const { connected, disconnect } = useWallet();
  return (
    <header className="border-b p-4 space-y-2">
      <nav className="flex gap-4 flex-wrap items-center">
        <strong>MORROW</strong>
        <Link href="/">Home</Link>
        <Link href="/trade">Trade</Link>
        <Link href="/vaults">Vaults</Link>
        <Link href="/settings">Settings</Link>
        <span className="ml-auto text-sm">
          {CLUSTER} · {RPC_URL}
        </span>
      </nav>
      <div className="flex gap-3 flex-wrap items-center text-sm">
        {CLUSTER === "localnet" ? (
          <>
            <label>
              Demo wallet:{" "}
              <select
                className="border"
                value={devWalletName ?? ""}
                onChange={(e) => {
                  if (connected) disconnect();
                  setDevWalletName((e.target.value || null) as DevWalletName | null);
                }}
              >
                <option value="">(browser wallet)</option>
                {DEV_WALLET_NAMES.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <button
              className="underline"
              title="The localnet starts empty on every restart; give the demo wallets fresh keys."
              onClick={() => {
                resetDevWallets();
                setDevWalletName(devWalletName);
                location.reload();
              }}
            >
              new demo keys
            </button>
            {!localnetInfo && <span className="text-red-700">Localnet RPC not reachable. Run `npm run localnet`.</span>}
          </>
        ) : null}
        {!devWalletName && <WalletMultiButton />}
        {wallet && <span>Connected: {shortKey(wallet.publicKey)} <code className="text-xs">{wallet.publicKey.toBase58()}</code></span>}
      </div>
      {CLUSTER === "localnet" && (
        <p className="text-xs">
          Localnet: Velocity&apos;s real devnet program and MORROW in a local SVM, with devnet state cloned on first use, a controlled
          SOL oracle and a house market maker. Trades here are not on devnet.
        </p>
      )}
    </header>
  );
}
