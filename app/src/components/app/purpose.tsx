import { Baby, CalendarClock, HeartHandshake, House, LockKeyhole, PiggyBank, Sparkles, UserRound, LockOpen } from "lucide-react";
import type { VaultPurpose, WithdrawalMode } from "@/lib/morrow/client";

export const PURPOSE: Record<VaultPurpose, { label: string; icon: typeof Baby }> = {
  child: { label: "Child", icon: Baby },
  home: { label: "Home", icon: House },
  retirement: { label: "Retirement", icon: CalendarClock },
  giving: { label: "Giving", icon: HeartHandshake },
  savings: { label: "Savings", icon: PiggyBank },
  other: { label: "Other", icon: Sparkles },
};

export const MODE: Record<WithdrawalMode, { label: string; icon: typeof Baby; rule: string }> = {
  flexible: { label: "Flexible", icon: LockOpen, rule: "Owner can withdraw any time." },
  timeLocked: { label: "Time-locked", icon: LockKeyhole, rule: "Owner can withdraw after the unlock date." },
  beneficiary: { label: "Beneficiary", icon: UserRound, rule: "Only the beneficiary, after the unlock date. Never the owner." },
};
