"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ArrowUpRight, ChartCandlestick, Code, Copy, ExternalLink, House, LayoutDashboard, LogOut, Menu, SlidersHorizontal, Vault, Wallet } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { toast } from "sonner";
import { LogoMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useMorrowContext } from "@/hooks/MorrowContext";
import { humanAge, useOracleStatus } from "@/hooks/useOracleStatus";
import { CLUSTER, MORROW_PROGRAM_ID, explorerAddress } from "@/lib/config";
import { DEV_WALLET_NAMES, resetDevWallets, type DevWalletName } from "@/lib/devWallets";
import { shortKey } from "@/lib/format";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/app", label: "Overview", icon: LayoutDashboard },
  { href: "/app/trade", label: "Trade", icon: ChartCandlestick },
  { href: "/app/vaults", label: "Vaults", icon: Vault },
  { href: "/app/settings", label: "Splits", icon: SlidersHorizontal },
];

const TITLES: Record<string, string> = { "/app": "Overview", "/app/trade": "Trade", "/app/vaults": "Vaults", "/app/vault": "Vault", "/app/settings": "Profit splits" };

function isActive(path: string, href: string) {
  if (href === "/app") return path === "/app";
  return path === href || (href === "/app/vaults" && path.startsWith("/app/vault"));
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname().replace(/\/$/, "") || "/";
  return (
    <nav className="space-y-0.5">
      {NAV.map((n) => {
        const active = isActive(path, n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
              active ? "bg-white/[0.08] text-white ring-1 ring-white/[0.06]" : "text-white/55 hover:bg-white/[0.04] hover:text-white",
            )}
          >
            <n.icon className="size-4" />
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

export function WalletControl({ compact = false }: { compact?: boolean }) {
  const { wallet, devWalletName } = useMorrowContext();
  const { disconnect, wallet: adapter } = useWallet();
  const { setVisible } = useWalletModal();
  if (!wallet) {
    return (
      <Button variant="primary" size={compact ? "sm" : "md"} className={cn(!compact && "w-full")} onClick={() => setVisible(true)}>
        <Wallet /> Connect wallet
      </Button>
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
          {!devWalletName && (
            <>
              <DropdownMenu.Separator className="my-1 h-px bg-white/[0.06]" />
              <DropdownMenu.Item
                className="flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-loss outline-none data-[highlighted]:bg-white/[0.07]"
                onSelect={() => disconnect()}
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

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col gap-6">
      <Link href="/" className="flex items-center gap-2 px-2 pt-1" onClick={onNavigate}>
        <LogoMark tone="light" />
        <span className="font-display text-xl font-semibold tracking-[-0.03em]">morrow</span>
      </Link>
      <div>
        <div className="mb-2 px-3 text-[11px] font-medium uppercase tracking-widest text-white/30">Platform</div>
        <NavLinks onNavigate={onNavigate} />
      </div>
      <div>
        <div className="mb-2 px-3 text-[11px] font-medium uppercase tracking-widest text-white/30">Resources</div>
        <div className="space-y-0.5 text-sm">
          <Link href="/" onClick={onNavigate} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-white/55 hover:bg-white/[0.04] hover:text-white">
            <House className="size-4" /> Home page
          </Link>
          <a href={SITE.repo} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-white/55 hover:bg-white/[0.04] hover:text-white">
            <Code className="size-4" /> Source code <ArrowUpRight className="ml-auto size-3.5 text-white/30" />
          </a>
        </div>
      </div>
      <div className="mt-auto space-y-3">
        {CLUSTER === "localnet" && <DevWalletPicker />}
        <NetworkCard />
        <WalletControl />
      </div>
    </div>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname().replace(/\/$/, "") || "/";
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-[264px] shrink-0 border-r border-line bg-surface p-4 lg:block">
        <SidebarBody />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-surface/80 px-4 backdrop-blur-xl md:px-8">
          <button className="grid size-9 place-items-center rounded-xl ring-1 ring-line lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="size-4" />
          </button>
          <h1 className="font-display text-lg font-medium tracking-tight">{TITLES[path] ?? "MORROW"}</h1>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full bg-white/[0.05] px-2.5 py-1 font-mono text-[11px] text-white/60 ring-1 ring-line sm:inline-flex">
              <span className={cn("size-1.5 rounded-full", CLUSTER === "devnet" ? "bg-gain" : "bg-lime")} />
              {CLUSTER === "devnet" ? "Solana devnet" : "Local fork"}
            </span>
            <div className="lg:hidden">
              <WalletControl compact />
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Menu" className="left-4 top-4 h-[calc(100dvh-2rem)] max-h-none w-[280px] translate-x-0 translate-y-0">
          <SidebarBody onNavigate={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
