"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { X } from "lucide-react";
import { RuleBox } from "@/components/scans/RuleBox";
import { SaveScan } from "@/components/scans/SavedScans";
import { Select } from "@/components/ui/Select";
import { ALL_SECTORS } from "@/lib/nse-symbols";
import { OUTLOOKS } from "@/lib/outlook-view";
import { THEMES } from "@/lib/themes";
import { CAPS, FILTERS, FILTER_GROUPS, STAGES, describe, isActive, type Filter, type ScreenParams } from "@/lib/screen";
import { cn } from "@/lib/utils";

const SIGNALS = [
  { value: "all", label: "Any signal" },
  { value: "POSITIVE", label: "Positive" },
  { value: "NEUTRAL", label: "Neutral" },
  { value: "CAUTION", label: "Caution" },
];

const PRESETS: { name: string; params: Record<string, string> }[] = [
  { name: "Strong and growing", params: { strengthMin: "75", revGrowMin: "15", earnGrowMin: "15" } },
  { name: "Low price, good returns", params: { peMax: "20", roeMin: "15", deMax: "80" } },
  { name: "Quality, low debt", params: { roeMin: "18", pmMin: "12", deMax: "50" } },
  { name: "Near their high", params: { offHighMax: "5", strengthMin: "70" } },
  { name: "Growing more than priced in", params: { impliedMax: "8", profit3Min: "12", roceMin: "15" } },
  { name: "Good companies, fallen", params: { roeMin: "15", deMax: "60", offHighMin: "30" } },
  { name: "Dividend payers", params: { divMin: "2.5", pmMin: "5" } },
  { name: "Institutions buying", params: { instNetMin: "25" } },
];

function normalize(sp: ScreenParams): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(sp)) {
    if (v == null || v === "" || v === "all" || k === "sort" || k === "dir") continue;
    out[k] = v;
  }
  return out;
}

export function ScreenerControls({ industries, searchParams, children }: { industries: string[]; searchParams: ScreenParams; children: React.ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [local, setLocal] = useState<Record<string, string>>(() => normalize(searchParams));

  // Follow the URL when it changes elsewhere: back, forward, or a typed search.
  const spKey = useMemo(() => JSON.stringify(normalize(searchParams)), [searchParams]);
  useEffect(() => { setLocal(JSON.parse(spKey)); }, [spKey]);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  function apply(next: Record<string, string>) {
    setLocal(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const qs = new URLSearchParams(next).toString();
      startTransition(() => router.replace(qs ? `/screener?${qs}` : "/screener", { scroll: false }));
    }, 220);
  }
  function set(key: string, value: string) {
    const next = { ...local };
    if (!value || value === "all") delete next[key];
    else next[key] = value;
    apply(next);
  }

  const chips = Object.entries(local).flatMap(([key, v]) => {
    const label = describe(key, v);
    return label ? [{ key, label }] : [];
  });
  const isPreset = (p: Record<string, string>) =>
    Object.keys(p).length === Object.keys(local).length && Object.entries(p).every(([k, v]) => local[k] === v);

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.name}
            type="button"
            aria-pressed={isPreset(p.params)}
            onClick={() => apply(p.params)}
            className={cn("rounded-md border px-3 py-1.5 text-sm", isPreset(p.params) ? "border-brand bg-brand text-brand-fg" : "border-border hover:bg-bg-2")}
          >
            {p.name}
          </button>
        ))}
      </div>

      <div className="mt-4"><RuleBox value={local.rule ?? ""} onApply={(rule) => set("rule", rule)} /></div>

      {chips.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {chips.map((c) => (
            <button key={c.key} type="button" onClick={() => set(c.key, "")} aria-label={`Remove ${c.label}`} className="inline-flex items-center gap-1.5 rounded-md bg-bg-2 px-2.5 py-1 text-sm hover:bg-border">
              {c.label} <X className="h-3.5 w-3.5 t-muted" />
            </button>
          ))}
          <button type="button" onClick={() => apply({})} className="px-1 text-sm t-mid underline-offset-4 hover:underline">Clear all</button>
          <SaveScan params={local} rules={chips.map((c) => c.label)} />
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto">
          {/* On phones the filters fold away so the results come first. */}
          <details className="group rounded-lg border border-border lg:hidden">
            <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium">Filters{chips.length ? ` (${chips.length} on)` : ""}</summary>
            <div className="border-t border-border p-4"><Filters local={local} set={set} industries={industries} /></div>
          </details>
          <div className="hidden rounded-lg border border-border p-4 lg:block"><Filters local={local} set={set} industries={industries} /></div>
        </aside>
        <div className={cn("min-w-0 transition-opacity", pending && "opacity-60")} aria-busy={pending}>{children}</div>
      </div>
    </>
  );
}

function Filters({ local, set, industries }: { local: Record<string, string>; set: (k: string, v: string) => void; industries: string[] }) {
  const select = (label: string, name: string, options: { value: string; label: string }[]) => (
    <label className="block">
      <span className="t-label">{label}</span>
      <span className="mt-1 block"><Select value={local[name] ?? "all"} onChange={(v) => set(name, v)} options={options} ariaLabel={label} /></span>
    </label>
  );
  return (
    <div>
      <div className="space-y-3">
        {select("Theme or group", "theme", [{ value: "all", label: "Any theme" }, ...THEMES.map((t) => ({ value: t.id, label: t.kind === "group" ? `${t.name} group` : t.name }))])}
        {select("What management expects", "outlook", [{ value: "all", label: "Anything" }, ...OUTLOOKS.map((o) => ({ value: o.value, label: o.value === "positive" ? "Positive or better" : o.label }))])}
        {select("Targets since the last call", "targets", [{ value: "all", label: "Any" }, { value: "raised", label: "Raised a target" }, { value: "cut", label: "Cut a target" }])}
        {select("Sector", "sector", [{ value: "all", label: "All sectors" }, ...ALL_SECTORS.map((s) => ({ value: s, label: s }))])}
        {select("Company size", "cap", [{ value: "all", label: "Any size" }, ...CAPS.map(({ value, label }) => ({ value, label }))])}
        {select("Price trend", "stage", [{ value: "all", label: "Any trend" }, ...STAGES.map(({ value, label }) => ({ value, label }))])}
        {select("Industry", "industry", [{ value: "all", label: "All industries" }, ...industries.map((i) => ({ value: i, label: i }))])}
        {select("Signal", "signal", SIGNALS)}
      </div>
      {FILTER_GROUPS.map((group, i) => {
        const items = FILTERS.filter((f) => f.group === group);
        const on = items.filter((f) => isActive(f, local[f.name])).length;
        return (
          <details key={group} open={i < 1 || on > 0} className="mt-4 border-t border-hairline pt-3">
            <summary className="cursor-pointer text-sm font-medium">{group}{on > 0 && <span className="t-muted"> ({on})</span>}</summary>
            <div className="mt-3 space-y-4">
              {items.map((f) => <FilterSlider key={f.name} filter={f} value={local[f.name]} onChange={(v) => set(f.name, v)} />)}
            </div>
          </details>
        );
      })}
    </div>
  );
}

function FilterSlider({ filter: f, value, onChange }: { filter: Filter; value: string | undefined; onChange: (v: string) => void }) {
  const on = isActive(f, value);
  const rest = f.edge === "min" ? f.min : f.max;
  const n = value !== undefined && Number.isFinite(Number(value)) ? Number(value) : rest;
  const amount = f.unit === "₹" ? `₹${n.toLocaleString("en-IN")}` : `${n}${f.unit ?? ""}`;
  return (
    <label className="block text-sm">
      <span className="flex items-baseline justify-between gap-2">
        <span className={on ? "font-medium" : "t-mid"}>{f.label}</span>
        <span className={cn("shrink-0 tabular-nums", on ? "font-medium" : "t-muted")}>{on ? `${f.edge === "min" ? "≥" : "≤"} ${amount}` : "Any"}</span>
      </span>
      <input
        type="range"
        min={f.min}
        max={f.max}
        step={f.step}
        value={n}
        onChange={(e) => onChange(Number(e.target.value) === rest ? "" : e.target.value)}
        onDoubleClick={() => onChange("")}
        title="Double-click to clear"
        className="mt-1 h-5 w-full cursor-pointer accent-brand"
      />
    </label>
  );
}
