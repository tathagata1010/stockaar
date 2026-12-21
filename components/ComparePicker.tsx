"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SymbolPicker } from "@/components/SymbolPicker";
import { compareHref } from "@/lib/compare";

export function ComparePicker({ first = "", second = "" }: { first?: string; second?: string }) {
  const router = useRouter();
  const [a, setA] = useState(first);
  const [b, setB] = useState(second);
  const same = a !== "" && a === b;

  return (
    <div className="surface grid gap-3 p-4 md:grid-cols-[1fr_auto_1fr_auto] md:items-center">
      <SymbolPicker size="sm" defaultSymbol={a} clearOnSelect={false} placeholder="First stock" onSelect={(e) => setA(e.symbol)} />
      <span className="text-center text-sm t-muted">vs</span>
      <SymbolPicker size="sm" defaultSymbol={b} clearOnSelect={false} placeholder="Second stock" onSelect={(e) => setB(e.symbol)} />
      <button
        type="button"
        disabled={!a || !b || same}
        onClick={() => router.push(compareHref(a, b))}
        className="btn-brand justify-center disabled:opacity-50"
      >
        Compare
      </button>
      {same && <p className="text-xs text-danger md:col-span-4">Pick two different stocks.</p>}
    </div>
  );
}
