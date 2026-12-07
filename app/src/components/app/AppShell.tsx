"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ArrowUpRight, ChartCandlestick, Code, Copy, ExternalLink, FlaskConical, House, LayoutDashboard, LogOut, Menu, SlidersHorizontal, Vault, Wallet } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { toast } from "sonner";
import { LogoMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { useMorrowContext } from "@/hooks/MorrowContext";
import { humanAge, useOracleStatus } from "@/hooks/useOracleStatus";
import { CLUSTER, MORROW_PROGRAM_ID, explorerAddress } from "@/lib/config";
import { DEV_WALLET_NAMES, TEST_WALLET, resetDevWallets, type DevWalletName } from "@/lib/devWallets";
import { shortKey } from "@/lib/format";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/app", label: "Overview", icon: LayoutDashboard },
  { href: "/app/trade", label: "Trade", icon: ChartCandlestick },
  { href: "/app/vaults", label: "Vaults", icon: Vault },
  { href: "/app/settings", label: "Splits", icon: SlidersHorizontal },
];

function isActive(path: string, href: string) {
  if (href === "/app") return path === "/app";
  return path === href || (href === "/app/vaults" && path.startsWith("/app/vault"));
}

function NavLinks({ className, fill = false }: { className?: string; fill?: boolean }) {
  const path = usePathname().replace(/\/$/, "") || "/";
  return (
    <nav className={cn(fill ? "grid grid-cols-4 gap-1" : "flex items-center gap-1", className)}>
      {NAV.map((n) => {
        const active = isActive(path, n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-full py-2 text-sm transition-colors",
              fill ? "justify-center px-2" : "px-3.5",
              active ? "bg-white text-ink" : "text-white/55 hover:bg-white/[0.06] hover:text-white",
            )}
          >
            <n.icon className={cn("size-4", fill && "max-[400px]:hidden")} />
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}

function NetworkCard() {
  const oracle = useOracleStatus("SOL-PERP");
  return (
    <div className="rounded-2xl bg-white/[0.03] p-4 ring-1 ring-line">
      <div className="flex items-center justify-between text-xs">
        <span className="text-white/45">Network</span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] text-white/75">
          <span className={cn("size-1.5 rounded-full", CLUSTER === "devnet" ? "bg-gain" : "bg-lime")} />
          {CLUSTER}
        </span>
      </div>
      <div className="mt-3 space-y-2 text-xs">
        <a href={explorerAddress(MORROW_PROGRAM_ID.toBase58())} target="_blank" rel="noreferrer" className="flex items-center justify-between text-white/45 hover:text-white">
          <span>Program</span>
          <span className="inline-flex items-center gap-1 font-mono text-white/70">
            {shortKey(MORROW_PROGRAM_ID)} <ArrowUpRight className="size-3" />
          </span>
        </a>
        {CLUSTER === "devnet" && (
          <div className="flex items-center justify-between text-white/45">
            <span>SOL-PERP feed</span>
            {oracle == null ? (
              <span className="text-white/30">checking…</span>
            ) : oracle.stale ? (
              <span className="text-loss">paused {oracle.ageSec != null ? humanAge(oracle.ageSec) : ""}</span>
            ) : (
              <span className="text-gain">live</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function DevWalletPicker() {
  const { devWalletName, setDevWalletName, localnetInfo } = useMorrowContext();
  const { connected, disconnect } = useWallet();
  return (
    <div className="rounded-2xl bg-lime/[0.06] p-3 ring-1 ring-lime/15">
      <div className="mb-2 text-[11px] font-medium uppercase tracking-widest text-lime/80">Local fork · demo wallets</div>
      <div className="grid grid-cols-3 gap-1">
        {DEV_WALLET_NAMES.map((n) => (
          <button
            key={n}
            onClick={() => {
              if (connected) disconnect();
              setDevWalletName(devWalletName === n ? null : (n as DevWalletName));
            }}
            className={cn("rounded-lg px-2 py-1.5 text-xs", devWalletName === n ? "bg-lime text-ink" : "bg-white/[0.05] text-white/70 hover:bg-white/10")}
          >
            {n}
          </button>
        ))}
      </div>
      <button
        className="mt-2 text-[11px] text-white/40 underline-offset-2 hover:text-white/70 hover:underline"
        onClick={() => {
          resetDevWallets();
          location.reload();
        }}
      >
        New demo keys
      </button>
      {!localnetInfo && <p className="mt-2 text-[11px] text-loss">Local RPC not reachable. Run npm run localnet.</p>}
    </div>
  );
}

const ITEM = "flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 outline-none data-[highlighted]:bg-white/[0.07]";

export function WalletControl({ compact = false }: { compact?: boolean }) {
  const { wallet, devWalletName, setDevWalletName } = useMorrowContext();
  const { disconnect, wallet: adapter } = useWallet();
  const { setVisible } = useWalletModal();
  if (!wallet) {
    if (CLUSTER !== "devnet")
      return (
        <Button variant="primary" size={compact ? "sm" : "md"} className={cn(!compact && "w-full")} onClick={() => setVisible(true)}>
          <Wallet /> Connect wallet
        </Button>
      );
    return (
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button variant="primary" size={compact ? "sm" : "md"} className={cn(!compact && "w-full")}>
            <Wallet /> Connect wallet
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content sideOffset={8} align="end" className="dark z-50 w-72 rounded-2xl border border-line bg-surface-2 p-1.5 text-sm text-white shadow-2xl">
            <DropdownMenu.Item className={ITEM} onSelect={() => setVisible(true)}>
              <Wallet className="size-4 text-white/60" />
              <span>
                <span className="block">Browser wallet</span>
                <span className="block text-xs text-white/45">Phantom, Solflare, Backpack… set to devnet</span>
              </span>
            </DropdownMenu.Item>
            <DropdownMenu.Item className={ITEM} onSelect={() => setDevWalletName(TEST_WALLET)}>
              <FlaskConical className="size-4 text-lime" />
              <span>
                <span className="block">Instant test wallet</span>
                <span className="block text-xs text-white/45">Created in this browser. Devnet test tokens only.</span>
              </span>
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    );
  }
  const addr = wallet.publicKey.toBase58();
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          className={cn(
            "flex items-center gap-3 rounded-2xl bg-white/[0.04] text-left ring-1 ring-line transition-colors hover:bg-white/[0.07]",
            compact ? "px-2.5 py-1.5" : "w-full p-2.5",
          )}
        >
          {adapter?.adapter.icon && !devWalletName ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={adapter.adapter.icon} alt="" className="size-8 rounded-lg" />
          ) : (
            <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-lime to-[#9fbf2a] font-display text-sm font-semibold text-ink">
              {(devWalletName ?? addr)[0]}
            </span>
          )}
          {!compact && (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{devWalletName ?? adapter?.adapter.name ?? "Wallet"}</span>
              <span className="block font-mono text-[11px] text-white/45">{shortKey(addr)}</span>
            </span>
          )}
          {compact && <span className="font-mono text-xs text-white/70">{shortKey(addr)}</span>}
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content sideOffset={8} align="end" className="dark z-50 min-w-52 rounded-2xl border border-line bg-surface-2 p-1.5 text-sm text-white shadow-2xl">
          <DropdownMenu.Item
            className="flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 outline-none data-[highlighted]:bg-white/[0.07]"
            onSelect={() => {
              navigator.clipboard.writeText(addr);
              toast.success("Address copied");
            }}
          >
            <Copy className="size-4 text-white/50" /> Copy address
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild className="flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 outline-none data-[highlighted]:bg-white/[0.07]">
            <a href={explorerAddress(addr)} target="_blank" rel="noreferrer">
              <ExternalLink className="size-4 text-white/50" /> View on Explorer
            </a>
          </DropdownMenu.Item>
          {(!devWalletName || devWalletName === TEST_WALLET) && (
            <>
              <DropdownMenu.Separator className="my-1 h-px bg-white/[0.06]" />
              <DropdownMenu.Item
                className="flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-loss outline-none data-[highlighted]:bg-white/[0.07]"
                onSelect={() => (devWalletName === TEST_WALLET ? setDevWalletName(null) : disconnect())}
              >
                <LogOut className="size-4" /> Disconnect
              </DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/** Network status, program link and resources, behind one button at the top right. */
function MoreMenu() {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button className="grid size-9 place-items-center rounded-full ring-1 ring-line transition-colors hover:bg-white/[0.06]" aria-label="Network and links">
          <Menu className="size-4" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content sideOffset={8} align="end" className="dark z-50 w-72 rounded-2xl border border-line bg-surface-2 p-2 text-sm text-white shadow-2xl">
          <NetworkCard />
          {CLUSTER === "localnet" && (
            <div className="mt-2">
              <DevWalletPicker />
            </div>
          )}
          <DropdownMenu.Separator className="my-2 h-px bg-white/[0.06]" />
          <DropdownMenu.Item asChild className="flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-white/70 outline-none data-[highlighted]:bg-white/[0.07]">
            <Link href="/">
              <House className="size-4 text-white/50" /> Home page
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild className="flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-white/70 outline-none data-[highlighted]:bg-white/[0.07]">
            <a href={SITE.repo} target="_blank" rel="noreferrer">
              <Code className="size-4 text-white/50" /> Source code <ArrowUpRight className="ml-auto size-3.5 text-white/30" />
            </a>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-3 px-4 md:px-8">
          <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="MORROW home">
            <LogoMark tone="light" />
            <span className="font-display text-xl font-semibold tracking-[-0.03em]">morrow</span>
          </Link>
          <NavLinks className="ml-6 hidden lg:flex" />
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full bg-white/[0.05] px-2.5 py-1 font-mono text-[11px] text-white/60 ring-1 ring-line lg:inline-flex">
              <span className={cn("size-1.5 rounded-full", CLUSTER === "devnet" ? "bg-gain" : "bg-lime")} />
              {CLUSTER === "devnet" ? "Solana devnet" : "Local fork"}
            </span>
            <WalletControl compact />
            <MoreMenu />
          </div>
        </div>
        {/* Phones and tablets: the same tabs on a second row. */}
        <div className="border-t border-line px-3 py-2 lg:hidden">
          <NavLinks fill />
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-8 md:py-10">{children}</main>
    </div>
  );
}
