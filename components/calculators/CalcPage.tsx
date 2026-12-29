import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { Disclaimer } from "@/components/Disclaimer";
import { NextSteps, type StepCard } from "@/components/NextSteps";
import { SendRow } from "@/components/share/SendRow";
import { CALC_GROUPS, CALCS, hrefOf } from "@/lib/calc";
import type { Calc, GroupId } from "@/lib/calc/types";
import { featureOf } from "@/lib/journeys";
import { jsonLdText, preview, siteUrl } from "@/lib/seo";

/** Each group's sums are a file of their own, so a loan page does not download the tax tables. */
const SETS: Record<GroupId, ComponentType<{ id: string; how: ReactNode }>> = {
  grow: dynamic(() => import("./sets/Grow")), save: dynamic(() => import("./sets/Save")), borrow: dynamic(() => import("./sets/Borrow")),
  tax: dynamic(() => import("./sets/Taxes")), plan: dynamic(() => import("./sets/Plan")), shares: dynamic(() => import("./sets/Shares")),
};
export const calcMeta = (c: Calc) => (preview({ title: `${c.name}: ${c.asks.replace(/\?$/, "")}`, description: `${c.about} Free, no login.`.slice(0, 165), alternates: { canonical: hrefOf(c) } }));

export function CalcPage({ calc }: { calc: Calc }) {
  const Set = SETS[calc.group], group = CALC_GROUPS.find((g) => g.id === calc.group)!, near = CALCS.filter((c) => c.group === calc.group && c.id !== calc.id && !calc.next.some((n) => n.href === hrefOf(c))).slice(0, 6);
  const cards: StepCard[] = calc.next.map((n) => ({ tool: featureOf(n.href.split("#")[0]) ?? "calculators", title: n.label, href: n.href, why: n.why, says: CALCS.find((c) => hrefOf(c) === n.href.split("#")[0])?.asks }));
  const ld = { "@context": "https://schema.org", "@type": "WebApplication", name: calc.name, description: calc.about, url: siteUrl() + hrefOf(calc), applicationCategory: "FinanceApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: 0, priceCurrency: "INR" } };
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(ld) }} />
      <div className="page-head !mb-4">
        <Link href="/calculators" className="inline-flex min-h-10 items-center gap-1.5 text-sm t-mid hover:text-fg"><ArrowLeft aria-hidden className="h-4 w-4" /> All calculators</Link>
        <h1 className="t-hero">{calc.name}</h1>
        <p className="mt-1 t-mid">{calc.asks}</p>
      </div>
      <Set id={calc.id} how={<div className="card divide-y divide-hairline px-4 sm:px-5">{calc.how.map((h) => <section key={h.q} className="max-w-3xl py-4"><h2 className="t-h3">{h.q}</h2><p className="mt-1 text-sm leading-relaxed t-mid">{h.a}</p></section>)}{calc.read && <p className="py-3 text-sm"><Link href={calc.read.href} className="inline-flex min-h-10 items-center font-medium underline underline-offset-4">{calc.read.label}</Link></p>}</div>} />
      <SendRow title={`${calc.name}: ${calc.asks}`} />
      <Disclaimer className="mt-4" />
      <NextSteps page="calculator" cards={cards} className="mt-6" />
      <nav aria-label={`More in ${group.name}`} className="mt-4">
        <p className="text-sm font-medium">More in {group.name.toLowerCase()}</p>
        <div className="mt-2 flex flex-wrap gap-2">{near.map((c) => <Link key={c.id} href={hrefOf(c)} prefetch={false} className="pill">{c.name}</Link>)}</div>
      </nav>
    </main>
  );
}
