import Link from "next/link";
import { cache } from "react";
import { AlertTriangle, Check, CircleAlert, Minus } from "lucide-react";
import { ScanArt } from "@/components/scans/ScanArt";
import { MoreItems } from "@/components/ui/More";
import { Panel } from "@/components/ui/Panel";
import { Delta } from "@/components/ui/StockCells";
import { companyChecks, type Check as CheckItem } from "@/lib/checks";
import { changesOf, getConcalls } from "@/lib/concalls";
import { getFundamentals } from "@/lib/fundamentals";
import { inShort, type Point } from "@/lib/in-short";
import type { SymbolEntry } from "@/lib/nse-symbols";
import { scansFor } from "@/lib/scans";
import { STAGES } from "@/lib/screen";
import { getTechnicals } from "@/lib/technical-universe";
import { themesOf } from "@/lib/themes";
import { buildRowFromParts, getUniverse } from "@/lib/universe";
import { getQuote } from "@/lib/upstox";
import { getVolumeView } from "@/lib/volume-store";
import { cn } from "@/lib/utils";

/** Read once per page view, though three cards use it. */
const factsOf = cache(async (entry: SymbolEntry) => {
  const [quote, fundamentals, snap, known, call, volume] = await Promise.all([
    getQuote(entry.symbol, entry.exchange),
    getFundamentals(entry.symbol, entry.exchange),
    getTechnicals(),
    getUniverse().then((u) => u.find((r) => r.entry.symbol === entry.symbol)),
    getConcalls().then((all) => all[entry.symbol]),
    getVolumeView(),
  ]);
  return { quote, fundamentals, snap, known, call, volume, t: snap?.rows[entry.symbol] };
});

/** What stands out, good and bad, each line leading to the figures behind it. */
export async function GoodAndWatch({ entry }: { entry: SymbolEntry }) {
  const { fundamentals, known, call, t } = await factsOf(entry);
  const short = inShort({ f: fundamentals, m: known?.metrics, t, outlook: known?.outlook, changes: call?.previousAt ? changesOf(call) : undefined, sector: entry.sector });
  if (!short.good.length && !short.watch.length) return null;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Points title="Going well" points={short.good} good />
      <Points title="Worth a closer look" points={short.watch} />
    </div>
  );
}

function Points({ title, points, good = false }: { title: string; points: Point[]; good?: boolean }) {
  return (
    <Panel title={title}>
      {points.length ? (
        <ul className="space-y-2.5 max-sm:-my-2 max-sm:space-y-0">
          {points.map((p) => (
            <li key={p.text} className="flex items-start gap-2.5 text-sm">
              {good ? <Check className="mt-px max-sm:mt-[9px] h-[18px] w-[18px] shrink-0 rounded-full bg-accent/10 p-[3px] text-accent" aria-hidden /> : <AlertTriangle className="mt-px max-sm:mt-[9px] h-[18px] w-[18px] shrink-0 rounded-full bg-warning/10 p-[3px] text-warning" aria-hidden />}
              <a href={`#${p.section}`} className="block underline-offset-4 hover:underline max-sm:py-2.5 max-sm:leading-snug">{p.text}</a>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm t-muted">Nothing stands out on our checks.</p>}
    </Panel>
  );
}

/** How the share has done against every other one, and which way it is heading. */
export async function StrengthAndTrend({ entry }: { entry: SymbolEntry }) {
  const { snap, t } = await factsOf(entry);
  if (!t || !snap) return null;
  const stage = STAGES.find((s) => s.value === t.stage);
  const moved = t.strength !== null && t.strengthBefore !== null ? t.strength - t.strengthBefore : 0;
  return (
    <Panel title="Strength and trend" lead="Against all the stocks we follow, recent months counting most">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-3xl font-semibold tabular-nums">{t.strength ?? "—"}<span className="ml-1 text-sm font-normal t-muted">of 99</span></span>
        {Math.abs(moved) >= 5 && <span className="text-sm"><span className={cn("font-medium", moved > 0 ? "text-accent" : "text-danger")}>{moved > 0 ? "▲" : "▼"} {Math.abs(moved)}</span> <span className="t-muted">in a month</span></span>}
      </div>
      {t.strength !== null && <div aria-hidden className="mt-2 h-2.5 overflow-hidden rounded-full bg-bg-2"><span className="bar-in block h-full rounded-full bg-d1" style={{ width: `${t.strength}%` }} /></div>}
      <p className="mt-2 text-sm t-mid">{t.strength === null ? "Too new to rate." : `It has outrun ${t.strength}% of them.`}</p>
      <dl className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-hairline bg-card-2 p-3">
          <dt className="text-xs t-muted">Price trend</dt>
          <dd className="mt-1 font-semibold">{stage?.label ?? "Too new to say"}</dd>
          {stage && <dd className="mt-0.5 t-caption">{stage.means}</dd>}
        </div>
        <div className="rounded-lg border border-hairline bg-card-2 p-3">
          <dt className="text-xs t-muted">Past three months</dt>
          <dd className="mt-1 font-semibold"><Delta value={t.r3m} /></dd>
          <dd className="mt-0.5 t-caption">Nifty <Delta value={snap.nifty.r3m} /></dd>
        </div>
      </dl>
    </Panel>
  );
}

/** Every scan the stock passes today, drawn the way the scans page draws them. */
export async function PassesScans({ entry }: { entry: SymbolEntry }) {
  const { quote, fundamentals, known, snap, volume } = await factsOf(entry);
  const scans = scansFor({ ...buildRowFromParts(entry, quote, fundamentals), metrics: known?.metrics, outlook: known?.outlook }, snap, volume.latest);
  const themes = themesOf(entry.symbol);
  return (
    <Panel title={scans.length ? `On ${scans.length} of our lists today` : "On none of our lists today"} lead="Open one to see the rule, the other stocks on it, and how such stocks did next">
      {scans.length > 0 && (
        <MoreItems first={3} className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {scans.map((s) => (
            <li key={s.id}>
              <Link href={`/scans/${s.id}`} prefetch={false} className="card-link flex h-full items-center gap-3 rounded-lg border border-hairline bg-card-2 p-2.5">
                <ScanArt id={s.id} group={s.group} />
                <span className="min-w-0"><span className={cn("block text-sm font-medium leading-snug", s.group === "Caution" && "text-warning")}>{s.name}</span><span className="mt-0.5 line-clamp-2 t-caption">{s.rule}</span></span>
              </Link>
            </li>
          ))}
        </MoreItems>
      )}
      {themes.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-1.5 text-sm t-mid">Part of {themes.map((th) => <Link key={th.id} href={`/themes/${th.id}`} prefetch={false} className="pill">{th.name}{th.kind === "group" ? " group" : ""}</Link>)}</div>}
      {!snap && <p className="mt-3 t-caption">Lists based on price are still loading. Reload in a few minutes.</p>}
    </Panel>
  );
}

const ICON = {
  ok: <Check className="h-[18px] w-[18px] rounded-full bg-accent/10 p-[3px] text-accent" aria-label="Yes" />,
  watch: <CircleAlert className="h-[18px] w-[18px] rounded-full bg-warning/10 p-[3px] text-warning" aria-label="Look closer" />,
  none: <Minus className="h-[18px] w-[18px] rounded-full bg-bg-2 p-[3px] text-muted" aria-label="No data" />,
} satisfies Record<CheckItem["status"], React.ReactNode>;

/** Yes-or-no questions with the figure and the bar for each. */
export async function QuickChecks({ entry }: { entry: SymbolEntry }) {
  const { fundamentals, t } = await factsOf(entry);
  const checks = companyChecks(fundamentals, entry.sector, t ?? null);
  const count = (s: CheckItem["status"]) => checks.filter((c) => c.status === s).length;
  const answered = checks.length - count("none");
  return (
    <Panel title={answered ? `${count("ok")} of ${answered} quick checks look fine` : "Quick checks"} lead={answered ? "Each has one fixed bar, shown beside it. They are starting points, not advice." : "No reported figures are available for this company yet."}>
      <div aria-hidden className="mb-2 flex gap-1">{checks.filter((c) => c.status !== "none").sort((a, b) => Number(b.status === "ok") - Number(a.status === "ok")).map((c) => <span key={c.label} className={cn("h-2 flex-1 rounded-full", c.status === "ok" ? "bg-d3" : "bg-bg-2")} />)}</div>
      <ul>
        {checks.map((c) => (
          <li key={c.label} className="flex items-start gap-2.5 border-b border-hairline py-2 text-sm last:border-0">
            <span className="mt-0.5 shrink-0">{ICON[c.status]}</span>
            <span className="min-w-0"><span className="block font-medium">{c.label}</span><span className="block t-muted">{c.detail}</span></span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
