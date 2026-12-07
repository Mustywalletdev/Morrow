"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import VaultDetail from "@/components/app/VaultDetail";
import { Skeleton } from "@/components/ui/skeleton";

// Static export: one page, the vault address comes from ?address=.
export default function VaultPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-[28px]" />}>
      <FromQuery />
    </Suspense>
  );
}

function FromQuery() {
  const address = useSearchParams().get("address") ?? "";
  return <VaultDetail address={address} />;
}
