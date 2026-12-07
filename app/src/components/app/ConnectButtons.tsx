"use client";
import { FlaskConical, Wallet } from "lucide-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { Button } from "@/components/ui/button";
import { useMorrowContext } from "@/hooks/MorrowContext";
import { TEST_WALLET } from "@/lib/devWallets";
import { CLUSTER } from "@/lib/config";
import { cn } from "@/lib/utils";

/** "Connect wallet" plus, on devnet, a one-tap in-browser test wallet so nothing has to be installed. */
export function ConnectButtons({ className, full = false, size = "md" }: { className?: string; full?: boolean; size?: "sm" | "md" | "lg" }) {
  const { setVisible } = useWalletModal();
  const { setDevWalletName } = useMorrowContext();
  return (
    <div className={cn("flex flex-col gap-2 sm:flex-row", full && "sm:flex-col", className)}>
      <Button variant="primary" size={size} className={cn(full && "w-full")} onClick={() => setVisible(true)}>
        <Wallet /> Connect wallet
      </Button>
      {CLUSTER === "devnet" && (
        <Button variant="subtle" size={size} className={cn(full && "w-full")} onClick={() => setDevWalletName(TEST_WALLET)}>
          <FlaskConical /> Use a test wallet
        </Button>
      )}
    </div>
  );
}
