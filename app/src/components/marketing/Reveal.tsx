import type { ReactNode } from "react";

/** Layout wrapper kept for the landing sections. Content is always visible: no scroll-in animation, nothing hidden until scripts load. */
export function Reveal({ children, className }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  return <div className={className}>{children}</div>;
}
