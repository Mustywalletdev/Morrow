"use client";
import { Accordion as A } from "radix-ui";
import { Plus } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const Accordion = A.Root;

export function AccordionItem({ className, ...props }: ComponentProps<typeof A.Item>) {
  return <A.Item className={cn("border-b border-black/10", className)} {...props} />;
}
export function AccordionTrigger({ className, children, ...props }: ComponentProps<typeof A.Trigger>) {
  return (
    <A.Header>
      <A.Trigger
        className={cn("group flex w-full items-center justify-between gap-6 py-6 text-left font-display text-lg font-medium md:text-xl", className)}
        {...props}
      >
        {children}
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white ring-1 ring-black/8 transition-transform duration-300 group-data-[state=open]:rotate-45">
          <Plus className="size-4" />
        </span>
      </A.Trigger>
    </A.Header>
  );
}
export function AccordionContent({ className, children, ...props }: ComponentProps<typeof A.Content>) {
  return (
    <A.Content className="overflow-hidden" {...props}>
      <div className={cn("max-w-2xl pb-6 text-[15px] leading-relaxed text-ink/60", className)}>{children}</div>
    </A.Content>
  );
}
