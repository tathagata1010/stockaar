"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Search } from "lucide-react";
import { Select } from "@/components/ui/Select";

type Option = { value: string; label: string };

/** Filters live in the address, so a filtered list can be shared or bookmarked. */
export function ConcallFilters({ params, tones, qualities, themes }: { params: Record<string, string>; tones: Option[]; qualities: Option[]; themes: Option[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(params.q ?? "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => { setQ(params.q ?? ""); }, [params.q]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function go(next: Record<string, string>) {
    const clean = Object.fromEntries(Object.entries(next).filter(([k, v]) => v && v !== "all" && k !== "page"));
    const qs = new URLSearchParams(clean).toString();
    startTransition(() => router.replace(qs ? `/concalls?${qs}` : "/concalls", { scroll: false }));
  }
  const set = (key: string) => (value: string) => go({ ...params, [key]: value });

  return (
    <div className="flex flex-wrap items-center gap-2" aria-busy={pending}>
      <label className="relative w-full sm:w-72">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            if (timer.current) clearTimeout(timer.current);
            const value = e.target.value;
            timer.current = setTimeout(() => go({ ...params, q: value.trim() }), 300);
          }}
          placeholder="Company, or a word such as capex"
          aria-label="Search companies and what was said"
          className="h-10 w-full rounded-md border border-border bg-card pl-9 pr-3 text-sm outline-none focus:border-brand"
        />
      </label>
      <div className="w-[calc(50%-0.25rem)] sm:w-44"><Select value={params.tone ?? "all"} onChange={set("tone")} options={[{ value: "all", label: "Any tone" }, ...tones]} ariaLabel="Management tone" /></div>
      <div className="w-[calc(50%-0.25rem)] sm:w-44"><Select value={params.quality ?? "all"} onChange={set("quality")} options={[{ value: "all", label: "Any results" }, ...qualities]} ariaLabel="Quarter's results" /></div>
      <div className="w-[calc(50%-0.25rem)] sm:w-48"><Select value={params.change ?? "all"} onChange={set("change")} options={[{ value: "all", label: "Any change" }, { value: "raised", label: "Raised a target" }, { value: "cut", label: "Cut a target" }]} ariaLabel="Change since the last call" /></div>
      <div className="w-[calc(50%-0.25rem)] sm:w-52"><Select value={params.theme ?? "all"} onChange={set("theme")} options={[{ value: "all", label: "Any theme" }, ...themes]} ariaLabel="Theme" /></div>
    </div>
  );
}
