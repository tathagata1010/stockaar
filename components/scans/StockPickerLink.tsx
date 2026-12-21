"use client";

import { useRouter } from "next/navigation";
import { SymbolPicker } from "@/components/SymbolPicker";

export function StockPickerLink({ symbol }: { symbol?: string }) {
  const router = useRouter();
  return (
    <SymbolPicker
      key={symbol}
      size="sm"
      defaultSymbol={symbol}
      clearOnSelect={false}
      placeholder="Pick a stock to see its scans"
      onSelect={(e) => router.push(`/scans/match?symbol=${encodeURIComponent(e.symbol)}`)}
    />
  );
}
