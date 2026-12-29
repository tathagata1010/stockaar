import Link from "next/link";
import { ColumnSwarm } from "@/components/anim/ColumnSwarm";
import { PageFooter } from "@/components/PageFooter";
import { StockLogo } from "@/components/StockLogo";
import { MoreItems } from "@/components/ui/More";
import { Panel } from "@/components/ui/Panel";
import { Tabbed } from "@/components/ui/Tabbed";
import { Lookup } from "@/components/warnings/Lookup";
import { FLAGS, stageWords, type Flag } from "@/lib/exchange-watch";
import { getWatch } from "@/lib/futures-days";
import { dateOf } from "@/lib/market-view";
import { NSE_SYMBOLS, SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "ASM and GSM List Today: Shares NSE Is Watching, Explained",
  description: "Which shares are under NSE's ASM, GSM or ESM watch, in insolvency, behind on a loan or with many shares pledged, and what each one means for a buyer. Updated after every close. Free, no login.",
  alternates: { canonical: "/warnings" },
});

const ORDER: { f: Flag; label: string; /** Under its column, where seven share a phone. */ short: string }[] = [
  { f: "asm-short", label: "Short-term watch", short: "Short-term" }, { f: "asm-long", label: "Long-term watch", short: "Long-term" }, { f: "gsm", label: "Graded watch", short: "Graded" }, { f: "esm", label: "Small-company watch", short: "Small firms" },
  { f: "insolvency", label: "In insolvency", short: "Insol\u00ADvent" }, { f: "default", label: "Missed a payment", short: "Missed loan" }, { f: "pledge", label: "Shares pledged", short: "Pledged" }, { f: "leaving-fo", label: "Leaving futures", short: "Leaving futures" },
];
export default async function WarningsPage() {
  const file = await getWatch(), name = (s: string) => SYMBOL_META_BY_SYMBOL[s]?.name ?? s;
  const lists = ORDER.map((o) => ({ ...o, ...FLAGS[o.f], rows: Object.entries(file.rows).flatMap(([s, list]) => list.filter((x) => x.f === o.f).map((x) => ({ s, x }))).sort((a, b) => b.x.since.localeCompare(a.x.since) || b.x.n - a.x.n || name(a.s).localeCompare(name(b.s))) })).filter((l) => l.rows.length);
  const all = [...Object.entries(file.rows), ...Object.entries(file.rest)], rest = Object.keys(file.rest).length;
  const known = new Set(NSE_SYMBOLS.map((x) => x.symbol)), shown = ORDER.filter((o) => all.some(([, l]) => l.some((x) => x.f === o.f)));
  const watched = Object.keys(file.rows).length, fresh = new Set(Object.entries(file.rows).flatMap(([s, list]) => (list.some((x) => x.since > file.from) ? [s] : []))).size;
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Shares NSE is watching</h1>
        <p className="mt-1.5 text-sm t-mid">An exchange puts a share on these lists to slow it down and warn buyers. It is not proof that anything is wrong.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title={`${all.length} shares are on a list, ${watched} of them among the ${NSE_SYMBOLS.length} we cover`} lead={`Solid dots are companies we cover. ${fresh} of those joined since ${dateOf(file.from)}.`} note={`From NSE's list for ${dateOf(file.day)}. A share on two lists has a dot in each.`}>
          <ColumnSwarm columns={shown.map((o) => ({ label: o.short, ink: o.f === "insolvency" || o.f === "default" ? "down" : o.f === "leaving-fo" ? "soft" : "warn" }))} rows={shown.flatMap((o, k) => all.flatMap(([s, list]) => list.filter((x) => x.f === o.f).map((x) => ({ s, n: name(s), k, v: stageWords(x) ?? undefined, faint: !known.has(s) }))))} />
        </Panel>
        <Panel title="Is a share you hold on a list?" lead={`NSE's whole list, with ${rest} smaller companies we do not cover`}>
          <Lookup day={dateOf(file.day)} rows={all.map(([s, list]) => ({ s, n: SYMBOL_META_BY_SYMBOL[s]?.name, on: list.map((x) => [FLAGS[x.f].name, stageWords(x)].filter(Boolean).join(", ")) }))} />
        </Panel>
      </div>
      <section aria-labelledby="lists" className="mt-8">
        <h2 id="lists" className="t-h2 mb-3">What each list means, and who is on it</h2>
        <Tabbed label="List" items={lists.map((l) => ({ id: l.f, label: l.label, count: l.rows.length, content: (
          <>
            <p className="mb-3 max-w-3xl text-sm t-mid">{l.means}</p>
            <MoreItems first={12} className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
              {l.rows.map(({ s, x }) => (
                <li key={s} className="border-b border-hairline">
                  <Link href={`/stock/${encodeURIComponent(s)}`} className="flex items-center gap-3 py-2.5">
                    <StockLogo symbol={s} size="sm" />
                    <span className="min-w-0 flex-1 leading-tight"><span className="block truncate text-sm font-medium">{name(s)}</span><span className="block text-xs t-muted">{x.since > file.from ? `Since ${dateOf(x.since)}` : `On or before ${dateOf(x.since)}`}</span></span>
                    {stageWords(x) && <span className="chip shrink-0">{stageWords(x)}</span>}
                  </Link>
                </li>
              ))}
            </MoreItems>
          </>
        ) }))} />
      </section>
      <PageFooter page="warnings" />
    </main>
  );
}
