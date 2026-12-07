import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium [&_svg]:size-3", {
  variants: {
    variant: {
      default: "bg-white/[0.07] text-white/75 ring-1 ring-white/10",
      gain: "bg-gain/12 text-gain ring-1 ring-gain/20",
      loss: "bg-loss/12 text-loss ring-1 ring-loss/20",
      lime: "bg-lime/15 text-lime ring-1 ring-lime/25",
      light: "bg-white text-ink/70 ring-1 ring-black/8",
      dark: "bg-ink text-white",
    },
  },
  defaultVariants: { variant: "default" },
});

export function Badge({ className, variant, ...props }: ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
