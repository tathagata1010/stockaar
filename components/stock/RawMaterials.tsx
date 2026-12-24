import Link from "next/link";
import { effectWords, moveWords, type MaterialLink } from "@/lib/materials";

/** World prices that touch this company's costs or income. Nothing when none is known. */
export function RawMaterials({ links }: { links: MaterialLink[] }) {
  if (!links.length) return null;
  return (
    <section className="card min-w-0 p-4 sm:p-5">
      <h3 className="t-h3">Prices that affect it</h3>
      <ul className="mt-2 border-t border-border text-sm">
        {links.map(({ material, price, pays, why }) => (
          <li key={material.id + String(pays)} className="border-b border-hairline py-2.5">
            <Link prefetch={false} href={`/materials#${material.id}`} className="font-medium underline-offset-2 hover:underline">{material.name} {moveWords(price)}</Link>
            <span className="block t-mid">{why}. {effectWords(pays, price.m3)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 t-caption">World prices, in rupees. Companies often fix prices ahead or pass a change on, so it can take a quarter or two to show, or not show at all.</p>
    </section>
  );
}
