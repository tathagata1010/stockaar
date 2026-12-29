import Link from "next/link";
import { PricesAt } from "@/components/anim/Live";
import { MarketField } from "@/components/home/MarketField";
import { Telling } from "@/components/home/Telling";
import { fieldOf } from "@/lib/field-data";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { SCANS } from "@/lib/scans";

/** The living picture at the top of the home page, with where its prices come from. */
export async function FieldSection() {
  const data = await getScanData(), field = data && fieldOf(data);
  if (!field) return null;
  return (
    <>
      <MarketField field={field} />
      <p className="mt-3 text-center text-xs leading-relaxed t-muted"><span className="whitespace-nowrap"><Dot className="bg-accent" /> rose <Dot className="ml-1.5 bg-danger" /> fell.</span> A larger dot is a larger company. <br className="max-sm:hidden" /><PricesAt>Prices up to {asOfLabel(data.snap.asOf)}</PricesAt>. Not advice. <Link href="/scans" className="underline underline-offset-4 hover:text-fg">All {SCANS.length} questions</Link></p>
    </>
  );
}

const Dot = ({ className }: { className: string }) => <span aria-hidden className={`inline-block h-2 w-2 rounded-full ${className}`} />;

/** The same answers in words, for someone new. The most surprising of today's is on the page from the start. */
export async function TellingSection() {
  const data = await getScanData(), field = data && fieldOf(data);
  if (!field?.asks.length) return <p className="tell-say">Stock research that shows its working.</p>;
  return <Telling answers={[...field.asks.map((a) => ({ id: a.id, n: a.hits.length, says: `companies ${a.says}.`, finding: a.finding ?? "", more: a.more ?? "", href: a.href })), { id: "", n: field.whole.n, says: `${field.whole.says}.`, finding: field.whole.finding, more: "" }]} />;
}

/** Hold the same room while the picture and the words are on their way. */
export const FieldWaiting = () => <div aria-hidden><div className="for-known h-[74px]" /><div className="flex h-[calc(min(88vw,360px)+90px)] items-center justify-center sm:h-[490px] lg:h-[520px]"><span className="aspect-square h-[min(80vw,330px)] rounded-full shimmer sm:h-[380px]" /></div></div>;
export const TellingWaiting = () => <div aria-hidden className="h-[228px] space-y-3 pt-1 sm:h-[300px]">{["w-11/12", "w-4/5", "w-3/5"].map((w) => <div key={w} className={`h-8 rounded shimmer sm:h-10 ${w}`} />)}</div>;
