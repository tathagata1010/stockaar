import Link from "next/link";
import { Check, CircleAlert, Minus } from "lucide-react";
import { companyChecks, type Check as CheckItem } from "@/lib/checks";
import { getFundamentals } from "@/lib/fundamentals";
import type { SymbolEntry } from "@/lib/nse-symbols";
import { scansFor } from "@/lib/scans";
import { STAGES } from "@/lib/screen";
import { Delta } from "@/components/ui/StockCells";
import { Strength } from "@/components/ui/Strength";
import { getTechnicals } from "@/lib/technical-universe";
import { buildRowFromParts, getUniverse } from "@/lib/universe";
import { themesOf } from "@/lib/themes";
import { AlertTriangle } from "lucide-react";
import { changesOf, getConcalls } from "@/lib/concalls";
import { inShort, type Point } from "@/lib/in-short";
import { getQuote } from "@/lib/upstox";

const ICON = {
  ok: <Check className="h-4 w-4 text-accent" aria-label="Yes" />,
  watch: <CircleAlert className="h-4 w-4 text-warning" aria-label="Look closer" />,
  none: <Minus className="h-4 w-4 text-muted" aria-label="No data" />,
} satisfies Record<CheckItem["status"], React.ReactNode>;

/** The first thing on a stock page: plain answers, then every scan the stock shows up in. */
export async function StockInsights({ entry }: { entry: SymbolEntry }) {
  const [quote, fundamentals, snap, known, call] = await Promise.all([
    getQuote(entry.symbol, entry.exchange),
    getFundamentals(entry.symbol, entry.exchange),
    getTechnicals(),
    getUniverse().then((u) => u.find((r) => r.entry.symbol === entry.symbol)),
    getConcalls().then((all) => all[entry.symbol]),
  ]);
  const checks = companyChecks(fundamentals, entry.sector, snap?.rows[entry.symbol] ?? null);
  const count = (s: CheckItem["status"]) => checks.filter((c) => c.status === s).length;
  const answered = checks.length - count("none");
  const scans = scansFor({ ...buildRowFromParts(entry, quote, fundamentals), metrics: known?.metrics, outlook: known?.outlook }, snap);

  const themes = themesOf(entry.symbol);
  const t = snap?.rows[entry.symbol];
  const short = inShort({ f: fundamentals, m: known?.metrics, t, outlook: known?.outlook, changes: call?.previousAt ? changesOf(call) : undefined, sector: entry.sector });
  const stage = STAGES.find((s) => s.value === t?.stage);

  return (
    <div>
      {(short.good.length > 0 || short.watch.length > 0) && (
        <div className="mb-8 grid gap-x-12 gap-y-6 border-b border-border pb-6 md:grid-cols-2">
          <Points title="Going well" points={short.good} good />
          <Points title="Worth a closer look" points={short.watch} />
        </div>
      )}
      {t && snap && (
        <dl className="mb-8 grid gap-x-10 gap-y-4 border-b border-border pb-6 sm:grid-cols-3">
          <div>
            <dt className="t-label">Strength rating</dt>
            <dd className="mt-1 text-lg"><Strength value={t.strength} change={t.strength !== null && t.strengthBefore !== null ? t.strength - t.strengthBefore : null} /></dd>
            <dd className="text-sm t-muted">{t.strength === null ? "Too new to rate" : `Has outrun ${t.strength}% of stocks, recent months counting most`}</dd>
          </div>
          <div>
            <dt className="t-label">Price trend</dt>
            <dd className="mt-1 text-lg font-medium">{stage?.label ?? "Too new to say"}</dd>
            {stage && <dd className="text-sm t-muted">{stage.means}</dd>}
          </div>
          <div>
            <dt className="t-label">Past three months</dt>
            <dd className="mt-1 text-lg font-medium"><Delta value={t.r3m} /></dd>
            <dd className="text-sm t-muted">Nifty <Delta value={snap.nifty.r3m} /></dd>
          </div>
        </dl>
      )}
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[1.4fr_1fr]">
      <section>
        <h2 className="t-h2">Quick checks</h2>
        <p className="mt-0.5 text-sm t-muted">
          {answered === 0
            ? "No reported figures are available for this company yet."
            : `${count("ok")} of ${answered} look fine${count("watch") ? `, ${count("watch")} need a closer look` : ""}. These are starting points, not advice.`}
        </p>
        <ul className="mt-3 border-t border-border">
          {checks.map((c) => (
            <li key={c.label} className="grid grid-cols-[20px_1fr] gap-x-2 border-b border-hairline py-2 text-sm sm:grid-cols-[20px_1fr_1fr]">
              <span className="pt-0.5">{ICON[c.status]}</span>
              <span className="font-medium">{c.label}</span>
              <span className="col-start-2 t-muted sm:col-start-3">{c.detail}</span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="t-h2">Shows up in</h2>
        <p className="mt-0.5 text-sm t-muted">{scans.length ? "Scans this stock passes right now" : "No scan picks it up right now"}</p>
        {scans.length > 0 && (
          <ul className="mt-3 border-t border-border">
            {scans.map((s) => (
              <li key={s.id} className="border-b border-hairline">
                <Link href={`/scans/${s.id}`} className="block py-2 text-sm hover:bg-bg-2">
                  <span className={s.group === "Caution" ? "font-medium text-warning" : "font-medium"}>{s.name}</span>
                  <span className="block t-caption">{s.rule}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {themes.length > 0 && (
          <p className="mt-4 text-sm t-mid">
            Part of: {themes.map((th, i) => <span key={th.id}>{i > 0 && ", "}<Link href={`/themes/${th.id}`} className="text-fg underline underline-offset-4">{th.name}{th.kind === "group" ? " group" : ""}</Link></span>)}
          </p>
        )}
        {!snap && <p className="mt-3 t-caption">Price-based scans are still loading. Reload in a few minutes.</p>}
      </section>
    </div>
    </div>
  );
}

function Points({ title, points, good = false }: { title: string; points: Point[]; good?: boolean }) {
  return (
    <section>
      <h2 className="t-h2">{title}</h2>
      {points.length ? (
        <ul className="mt-2 space-y-2">
          {points.map((p) => (
            <li key={p.text} className="flex items-start gap-2.5 text-[15px]">
              {good ? <Check className="mt-1 h-4 w-4 shrink-0" aria-hidden /> : <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-warning" aria-hidden />}
              <a href={`#${p.section}`} className="underline-offset-4 hover:underline">{p.text}</a>
            </li>
          ))}
        </ul>
      ) : <p className="mt-2 text-sm t-muted">{good ? "Nothing stands out on our checks." : "Nothing stands out on our checks."}</p>}
    </section>
  );
}
