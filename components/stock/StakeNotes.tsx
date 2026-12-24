import Link from "next/link";
import type { Owners } from "@/lib/owners";
import { howWords, promoterNet, type StakeNote } from "@/lib/stake-changes";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const SHOWN = 6;

/** A promoter buying every day files a notice every day. Those read as one line, newest figures kept. */
function gathered(notes: StakeNote[]): (StakeNote & { from: string; count: number })[] {
  const by = new Map<string, StakeNote & { from: string; count: number }>();
  for (const n of [...notes].sort((a, b) => b.on.localeCompare(a.on))) {
    const key = `${n.who}|${n.how}|${n.promoter}|${n.change > 0}`, had = by.get(key);
    if (had) by.set(key, { ...had, change: had.change + n.change, from: n.on, count: had.count + 1 });
    else by.set(key, { ...n, from: n.on, count: 1 });
  }
  return [...by.values()];
}

/** Notices by promoters and large holders, which arrive long before the quarterly filing. */
export function StakeNotes({ notes, owners, linkTo }: { notes: StakeNote[]; owners?: Owners; /** The page of a holder we have one for. */ linkTo: (who: string) => string | null }) {
  if (!notes.length) return null;
  const own = promoterNet(notes, owners);
  const size = own ? Math.abs(own.net).toFixed(2) : "";
  return (
    <section className="card min-w-0 p-4 sm:p-5">
      <h3 className="t-h3">Large holders buying and selling</h3>
      {own && own.net !== 0 && <p className="mt-1 text-sm t-mid">{own.net > 0 ? `Promoters bought ${size}% of the company on the exchange in the past six months, after counting what they sold.` : `Promoters sold ${size}% of the company on the exchange in the past six months, after counting what they bought.`}</p>}
      <div className="mt-3 overflow-x-auto">
        <table className="data-table">
          <thead><tr><th>Who</th><th className="num">Change</th><th className="num">Now holds</th><th className="num">Up to</th></tr></thead>
          <tbody>
            {gathered(notes).slice(0, SHOWN).map((n) => {
              const href = linkTo(n.who);
              return (
                <tr key={`${n.who} ${n.how} ${n.change > 0}`}>
                  <td className="min-w-[180px] !whitespace-normal">{href ? <Link prefetch={false} href={href} className="font-medium hover:underline">{n.who}</Link> : <span className="font-medium">{n.who}</span>}<span className="block t-caption"><span className="inline-block first-letter:uppercase">{n.promoter ? "promoter, " : ""}{howWords(n)}</span>{n.count > 1 && `, ${n.count} notices since ${day(n.from)}`}</span></td>
                  <td className="num whitespace-nowrap font-medium">{n.change > 0 ? "+" : "−"}{Math.abs(n.change).toFixed(2)}%</td>
                  <td className="num">{n.after.toFixed(2)}%</td>
                  <td className="num whitespace-nowrap">{day(n.on)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 max-w-3xl t-caption">Percent of the whole company, from notices filed with NSE in the past year. A notice is due when someone crosses 5% or moves by 2%, so the trade that led to it can be small, and smaller holders are not listed.</p>
    </section>
  );
}
