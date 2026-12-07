"use client";
/** Small building blocks shared by the app pages. */
import type { ReactNode } from "react";
import { Wallet } from "lucide-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CLUSTER } from "@/lib/config";
import { cn } from "@/lib/utils";

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        <h2 className="font-display text-3xl font-medium tracking-[-0.03em] md:text-4xl">{title}</h2>
        {description && <p className="mt-2 max-w-2xl text-sm text-white/50">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({
  label,
  value,
  hint,
  icon: Icon,
  tone,
  loading,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: typeof Wallet;
  tone?: "gain" | "loss" | "lime";
  loading?: boolean;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between text-sm text-white/50">
        <span>{label}</span>
        {Icon && (
          <span className="grid size-8 place-items-center rounded-xl bg-white/[0.04] ring-1 ring-line">
            <Icon className="size-4 text-white/60" />
          </span>
        )}
      </div>
      {loading ? (
        <Skeleton className="mt-4 h-9 w-32" />
      ) : (
        <div
          className={cn(
            "mt-3 font-display text-[32px] font-medium leading-none tracking-[-0.03em] font-feature-tnum",
            tone === "gain" && "text-gain",
            tone === "loss" && "text-loss",
            tone === "lime" && "text-lime",
          )}
        >
          {value}
        </div>
      )}
      {hint && <div className="mt-2.5 text-xs text-white/40">{hint}</div>}
    </Card>
  );
}

export function EmptyState({ icon: Icon, title, body, action, className }: { icon: typeof Wallet; title: string; body: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <Card className={cn("flex flex-col items-center px-6 py-14 text-center", className)}>
      <span className="grid size-14 place-items-center rounded-2xl bg-white/[0.04] ring-1 ring-line">
        <Icon className="size-6 text-white/60" />
      </span>
      <h3 className="mt-5 font-display text-xl font-medium">{title}</h3>
      <p className="mt-2 max-w-sm text-sm text-white/50">{body}</p>
      {action && <div className="mt-6">{action}</div>}
    </Card>
  );
}
