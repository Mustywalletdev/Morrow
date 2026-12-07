import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Fades and lifts its children in as they scroll into view (pure CSS, no JavaScript). */
export function Reveal({ children, className }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  return <div className={cn("reveal", className)}>{children}</div>;
}
