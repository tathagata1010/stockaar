import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { ShareLink } from "@/components/ShareLink";
import { YearFilm } from "@/components/year/YearFilm";
import { YearTurn } from "@/components/newyear/YearTurn";
import { getFutures } from "@/lib/futures-days";
import { getIndexFile, getStockDays } from "@/lib/market-days";
import { dateOf } from "@/lib/market-view";
import { closing } from "@/lib/new-year";
import { getYearTurn } from "@/lib/new-year-data";
import { yearFilm, type YearFilm as Film } from "@/lib/year-film";
import kept from "@/lib/year-films.json";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

const YEAR = 2026;
export const metadata = preview({
  title: "Indian Stock Market 2026 in One Minute: Best and Worst Stocks and Sectors",
  description: "2026 on NSE, told by a hundred dots: how many companies rose, the best and worst sectors, the wildest day, and the stocks that rose and fell most. Free, no login.",
  alternates: { canonical: "/2026" },
});

let made: { key: string; film: Film | null } | null = null;
async function getFilm(): Promise<Film | null> {
  const [stocks, index, futures] = await Promise.all([getStockDays(), getIndexFile(), getFutures()]), key = [stocks, index, futures].map((f) => f.days.at(-1)).join(":");
  if (made?.key !== key) made = { key, film: yearFilm(YEAR, stocks, index, futures) };
  // Once the prices held start after January, the copy that ships with the app is shown.
  return made.film ?? (kept as unknown as Record<string, Film>)[YEAR] ?? null;
}
export default async function YearPage() {
  const [film, turned] = await Promise.all([getFilm(), getYearTurn(31)]), turn = turned?.year === YEAR ? turned : null;
  return (
    <main>
      <div className="page-head !mb-4 flex items-end justify-between gap-4">
        <div>
          <h1 className="t-hero">{YEAR} in one minute</h1>
          <p className="mt-1 text-sm t-mid">A hundred dots tell the market&rsquo;s year.</p>
        </div>
        <ShareLink title={`The Indian stock market's ${YEAR}, in one minute`} />
      </div>
      {!film ? <Preparing what="pictures" /> : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,500px)_minmax(0,1fr)] lg:gap-10">
          <YearFilm year={YEAR} scenes={turn ? [...film.scenes, closing(turn)] : film.scenes} line={film.whole ? "The whole year" : `Up to ${dateOf(film.to)}`} />
          {/* The same sentences to read, for anyone who would rather not watch. */}
          <div className="min-w-0">
            {turn && <YearTurn turn={turn} film={false} className="mb-4 lg:mb-8 lg:!block" />}
            <h2 className="t-h2 max-lg:hidden">The year in {film.scenes.length} lines</h2>
            <details className="card p-4 lg:hidden"><summary className="min-h-11 cursor-pointer content-center font-medium">Read it instead</summary><Lines film={film} /></details>
            <div className="mt-3 max-lg:hidden"><Lines film={film} /></div>
          </div>
        </div>
      )}
      {film && <p className="mt-4 text-xs t-muted">From the last close of {YEAR - 1} to {dateOf(film.to)}, over {film.companies.toLocaleString("en-IN")} companies we cover that traded all year. Prices are adjusted for splits and bonuses, and leave out dividends. Companies that split off part of their business are not counted. The voice is computer-made and rounds the figures.</p>}
      <PageFooter page="year" />
    </main>
  );
}

const Lines = ({ film }: { film: Film }) => (
  <ol className="divide-y divide-hairline">
    {film.scenes.map((s, i) => (
      <li key={i} className="flex gap-4 py-3"><span className="w-5 shrink-0 text-sm tabular-nums t-muted">{i + 1}</span><div><p className="font-medium">{s.says}</p><p className="mt-0.5 text-sm t-mid">{s.kind === "list" ? s.rows.map((r) => `${r.name} ${r.value}`).join(", ") : s.note}</p></div></li>
    ))}
  </ol>
);
