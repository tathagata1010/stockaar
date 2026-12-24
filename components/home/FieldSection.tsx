import Link from "next/link";
import { PricesAt } from "@/components/anim/Live";
import { MarketField } from "@/components/home/MarketField";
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
      <p className="mt-3 text-center text-xs t-muted"><PricesAt>Prices up to {asOfLabel(data.snap.asOf)}</PricesAt>. Not advice. <Link href="/scans" className="underline underline-offset-4 hover:text-fg">All {SCANS.length} questions</Link></p>
    </>
  );
}

/** Holds the same room while the picture is on its way. */
export const FieldWaiting = () => <div aria-hidden className="flex h-[calc(min(88vw,360px)+146px)] items-center justify-center sm:h-[546px] lg:h-[576px]"><span className="aspect-square h-[min(80vw,330px)] rounded-full shimmer sm:h-[380px]" /></div>;
