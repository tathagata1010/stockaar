import Link from "next/link";
import { notFound } from "next/navigation";
import { Finder } from "@/components/funds/Finder";
import { FundNote } from "@/components/funds/bits";
import { PageFooter } from "@/components/PageFooter";
import { StatTile } from "@/components/ui/Visuals";
import { getFundBook } from "@/lib/funds/data";
import { GROUP, KIND, KINDS } from "@/lib/funds/kinds";
import { asSlim } from "@/lib/funds/slim";
import type { KindId } from "@/lib/funds/types";
import { costOf, kindWords } from "@/lib/funds/view";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ kind: string }> };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export async function generateMetadata({ params }: Props) {
  const k = KIND[(await params).kind as KindId];
  return k ? preview({ title: `${cap(kindWords(k.id))} in India: Returns and Charges Compared`, description: `${k.holds}. Every one of India's ${kindWords(k.id)}, with 1, 3, 5 and 10-year returns, the index beside each, and what it charges a year. Free, no login.`.slice(0, 165), alternates: { canonical: `/funds/category/${k.id}` } }) : {};
}
export default async function KindPage({ params }: Props) {
  const id = (await params).kind as KindId, book = await getFundBook(), k = book.kinds.find((x) => x.id === id);
  if (!k) notFound();
  const list = book.funds.filter((f) => f.k === id), y5 = list.flatMap((f) => f.yd[2] ?? []).sort((a, b) => b - a), costs = list.flatMap((f) => costOf(f) ?? []), first = [...list].filter((f) => f.yd[2] !== null).sort((a, b) => b.yd[2]! - a.yd[2]!).slice(0, 20).map(asSlim), near = KINDS.filter((x) => x.group === k.group && x.id !== id && book.kinds.some((b) => b.id === x.id));
  return (
    <main>
      <div className="page-head !mb-4">
        <p className="text-sm t-mid"><Link href="/funds#kinds" className="inline-flex min-h-10 items-center hover:underline">Mutual funds</Link> / {GROUP[k.group].name}</p>
        <h1 className="t-hero">{cap(kindWords(id))}</h1>
        <p className="mt-1 t-mid">{k.holds}.</p>
      </div>
      <div className="mb-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatTile value={String(k.count)} label="Funds" />
        <StatTile value={k.mid[2] !== null ? `${k.mid[2].toFixed(1)}%` : "–"} label="The middle one made" note={y5.length ? `A year over five. From ${y5.at(-1)!.toFixed(0)}% to ${y5[0].toFixed(0)}%` : "None is five years old"} />
        <StatTile value={k.cost !== null ? `${k.cost.toFixed(2)}%` : "–"} label="It charges a year" note={costs.length ? `From ${Math.min(...costs).toFixed(2)}% to ${Math.max(...costs).toFixed(2)}%` : undefined} />
        <StatTile value={k.ahead.of ? `${k.ahead.ahead} of ${k.ahead.of}` : "–"} label="Beat their index" note="Over five years, direct plan" />
      </div>
      <Finder fixed={{ kind: id, group: "" }} first={first.length ? first : undefined} />
      <nav aria-label="Other kinds" className="mt-6"><p className="text-sm font-medium">Others like these</p><div className="mt-2 flex flex-wrap gap-2">{near.map((x) => <Link key={x.id} href={`/funds/category/${x.id}`} prefetch={false} className="pill">{x.name}</Link>)}</div></nav>
      <FundNote day={book.day} costsOn={book.costsOn} />
      <PageFooter page="fund-list" />
    </main>
  );
}
