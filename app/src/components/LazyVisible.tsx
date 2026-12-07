"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Mounts its children only once they come near the viewport, so heavy widgets don't slow the first paint. */
export function LazyVisible({ children, fallback, margin = "300px", className }: { children: ReactNode; fallback?: ReactNode; margin?: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShow(true);
          io.disconnect();
        }
      },
      { rootMargin: margin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [margin]);
  return (
    <div ref={ref} className={className}>
      {show ? children : fallback}
    </div>
  );
}
