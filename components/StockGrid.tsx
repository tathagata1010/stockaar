"use client";

import { useState } from "react";
import type { UniverseRow } from "@/lib/universe";
import { StockTable } from "@/components/StockTable";

const PAGE = 20;

/** A stock list is always a table. Long lists open in steps. */
export function StockGrid({
  rows,
  showSignal = false,
  showScore = true,
  emptyText = "No stocks match.",
}: {
  rows: UniverseRow[];
  showSignal?: boolean;
  showScore?: boolean;
  emptyText?: string;
}) {
  const [limit, setLimit] = useState(PAGE);
  return (
    <>
      <StockTable rows={rows.slice(0, limit)} showSignal={showSignal} showScore={showScore} emptyText={emptyText} />
      {rows.length > limit && (
        <button type="button" onClick={() => setLimit((l) => l + PAGE)} className="btn-ghost mt-3">
          Show more ({rows.length - limit} left)
        </button>
      )}
    </>
  );
}
