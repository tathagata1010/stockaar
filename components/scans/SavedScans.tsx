"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bookmark, Trash2 } from "lucide-react";
import { toast } from "@/lib/toast";

type Saved = { name: string; query: string; rules: string[] };
const KEY = "stockaar:saved-scans";
const MAX = 30;

function read(): Saved[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((s) => typeof s?.name === "string" && typeof s?.query === "string" && Array.isArray(s?.rules)) : [];
  } catch {
    return [];
  }
}

export function SaveScan({ params, rules }: { params: Record<string, string>; rules: string[] }) {
  function save() {
    const name = window.prompt("Name this scan", rules.slice(0, 2).join(", "))?.trim();
    if (!name) return;
    const query = new URLSearchParams(params).toString();
    const next = [{ name: name.slice(0, 60), query, rules }, ...read().filter((s) => s.query !== query)].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(next));
    toast.success("Scan saved", "Find it at the top of the Scans page on this device.");
  }
  return (
    <button type="button" onClick={save} className="btn-ghost ml-auto"><Bookmark className="h-4 w-4" /> Save this scan</button>
  );
}

/** Scans saved on this device. Renders nothing until there is one. */
export function SavedScans() {
  const [list, setList] = useState<Saved[]>([]);
  useEffect(() => { setList(read()); }, []);
  if (!list.length) return null;
  const remove = (query: string) => {
    const next = list.filter((s) => s.query !== query);
    localStorage.setItem(KEY, JSON.stringify(next));
    setList(next);
  };
  return (
    <section aria-labelledby="saved" className="mb-10 grid gap-x-8 gap-y-3 lg:grid-cols-[180px_1fr]">
      <div>
        <h2 id="saved" className="t-h2">Yours</h2>
        <p className="mt-0.5 text-sm t-muted">Saved on this device</p>
      </div>
      <ul className="border-t border-border">
        {list.map((s) => (
          <li key={s.query} className="flex items-center gap-2 border-b border-hairline">
            <Link href={`/screener?${s.query}`} className="min-w-0 flex-1 py-3 hover:bg-bg-2 sm:px-2">
              <span className="block truncate text-[15px] font-medium">{s.name}</span>
              <span className="block truncate text-sm t-muted">{s.rules.join(", ")}</span>
            </Link>
            <button type="button" onClick={() => remove(s.query)} aria-label={`Delete ${s.name}`} className="rounded p-2 t-muted hover:bg-bg-2 hover:text-fg"><Trash2 className="h-4 w-4" /></button>
          </li>
        ))}
      </ul>
    </section>
  );
}
