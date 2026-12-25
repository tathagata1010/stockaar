"use client";

import { BarChart3, Table2 } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export type View = { id: string; label: string; node: React.ReactNode };

/** A row of choices where one is on. */
export function Segmented({ label, options, value, onChange, className }: { label: string; options: { id: string; label: React.ReactNode }[]; value: string; onChange: (id: string) => void; className?: string }) {
  return (
    <div role="group" aria-label={label} className={cn("seg", className)}>
      {options.map((o) => <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.label}</button>)}
    </div>
  );
}

const KEY = "stockaar:view:v1";
const CHANGED = "stockaar:view";

/**
 * A card whose content is a chart, with the same figures as a table one tap away. `views`
 * adds a second choice, such as quarters or years. The chart or table choice is remembered
 * on this device and holds for every card, so someone who prefers tables sets it once.
 */
export function ViewPanel({ title, lead, note, id, className, views }: { title: string; lead?: React.ReactNode; note?: React.ReactNode; id?: string; className?: string; views: { id: string; label: string; chart: React.ReactNode; table?: React.ReactNode }[] }) {
  const [view, setView] = useState(views[0]?.id ?? "");
  const [as, setAs] = useState<"chart" | "table">("chart");
  useEffect(() => {
    const read = () => { try { setAs(localStorage.getItem(KEY) === "table" ? "table" : "chart"); } catch { /* Storage is off. */ } };
    read();
    window.addEventListener(CHANGED, read);
    return () => window.removeEventListener(CHANGED, read);
  }, []);
  const choose = (v: string) => {
    setAs(v as "chart" | "table");
    try { localStorage.setItem(KEY, v); window.dispatchEvent(new Event(CHANGED)); } catch { /* Storage is off. */ }
  };
  const tables = views.some((v) => v.table);
  return (
    <section id={id} className={cn("card min-w-0 scroll-mt-4 lg:scroll-mt-16 p-4 sm:p-5", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h3 className="t-h3">{title}</h3>
          {lead && <p className="mt-0.5 max-w-3xl text-sm t-mid">{lead}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {views.length > 1 && <Segmented label="Period" options={views} value={view} onChange={setView} />}
          {tables && <Segmented label="Show as" options={[{ id: "chart", label: <><BarChart3 className="h-3.5 w-3.5" aria-hidden />Chart</> }, { id: "table", label: <><Table2 className="h-3.5 w-3.5" aria-hidden />Table</> }]} value={as} onChange={choose} />}
        </div>
      </div>
      {/* Both stay in the page, so search engines and "find in page" see the figures either way. */}
      {views.map((v) => (
        <div key={v.id} hidden={v.id !== view} className="mt-4">
          <div hidden={as === "table" && !!v.table}>{v.chart}</div>
          {v.table && <div hidden={as !== "table"} className="overflow-x-auto">{v.table}</div>}
        </div>
      ))}
      {note && <p className="mt-3 max-w-3xl t-caption">{note}</p>}
    </section>
  );
}
