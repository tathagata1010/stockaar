"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { SymbolPicker } from "@/components/SymbolPicker";

const Sheet = dynamic(() => import("./Sheet"), { ssr: false });

/** Pick a company, and its picture opens ready to send. */
export function AnyStock() {
  const [at, setAt] = useState<{ symbol: string; name: string } | null>(null);
  return (
    <>
      <SymbolPicker placeholder="Any company, such as ITC" onSelect={(e) => setAt({ symbol: e.symbol, name: e.name })} />
      {at && <Sheet path={`/stock/${encodeURIComponent(at.symbol)}`} title={at.name} onClose={() => setAt(null)} />}
    </>
  );
}
