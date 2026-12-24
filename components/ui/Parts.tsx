"use client";

import { useState, type ReactNode } from "react";

/** Parts of one tab, one shown at a time. All of them stay in the HTML, so search engines and "find in page" on an open part still work. */
export function Parts({ items, label }: { items: { id: string; label: string; content: ReactNode }[]; label: string }) {
  const [active, setActive] = useState(items[0]?.id ?? "");
  if (items.length < 2) return <>{items[0]?.content}</>;
  return (
    <div>
      <div role="group" aria-label={label} className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {items.map((i) => <button key={i.id} type="button" className="pill shrink-0" aria-pressed={active === i.id} onClick={() => setActive(i.id)}>{i.label}</button>)}
      </div>
      {items.map((i) => <div key={i.id} hidden={active !== i.id}>{i.content}</div>)}
    </div>
  );
}
