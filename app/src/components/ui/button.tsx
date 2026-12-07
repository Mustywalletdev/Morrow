import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-all duration-200 disabled:pointer-events-none disabled:opacity-45 active:scale-[0.98] [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-ink text-white shadow-[0_8px_24px_-8px_rgb(0_0_0/0.45)] hover:bg-black/85",
        light: "bg-white text-ink shadow-[0_1px_0_rgb(0_0_0/0.04),0_8px_24px_-12px_rgb(0_0_0/0.25)] ring-1 ring-black/5 hover:bg-white/80",
        outline: "border border-black/15 bg-transparent text-ink hover:bg-black/5",
        ghost: "text-ink/70 hover:bg-black/5 hover:text-ink",
        lime: "bg-lime text-ink hover:brightness-95",
        // Dark app surfaces
        primary: "bg-white text-ink hover:bg-white/90",
        subtle: "bg-white/[0.06] text-white ring-1 ring-white/10 hover:bg-white/10",
        quiet: "text-white/60 hover:bg-white/[0.06] hover:text-white",
        gain: "bg-gain text-ink hover:brightness-95",
        loss: "bg-loss text-white hover:brightness-95",
      },
      size: {
        sm: "h-8 px-3.5 text-[13px]",
        md: "h-10 px-5 text-sm",
        lg: "h-12 px-6 text-[15px]",
        icon: "size-9",
      },
    },
    defaultVariants: { variant: "default", size: "md" },
  },
);

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
