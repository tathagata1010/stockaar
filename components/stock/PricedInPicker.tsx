"use client";

import { useRouter } from "next/navigation";
import { SymbolPicker } from "@/components/SymbolPicker";

export function PricedInPicker({ current }: { current: string }) {
  const router = useRouter();
  return <SymbolPicker key={current} size="sm" defaultSymbol={current} clearOnSelect={false} recentKey="stockaar:priced-in:recents" onSelect={(e) => router.push(`/tools/priced-in?symbol=${encodeURIComponent(e.symbol)}`, { scroll: false })} />;
}
