import { CalcHub, type CalcCard } from "@/components/calculators/CalcHub";
import { PageFooter } from "@/components/PageFooter";
import { CALC_GROUPS, CALCS, hrefOf } from "@/lib/calc";
import { preview } from "@/lib/seo";

export const metadata = preview({
  title: "Financial Calculators for India: SIP, EMI, Tax, PPF, Retirement",
  description: `${CALCS.length} free calculators with a picture for every answer: SIP, EMI, income tax old and new, PPF, EPF, FD, HRA, gratuity, retirement and trading charges. No login.`,
  alternates: { canonical: "/calculators" },
});
const CARDS: CalcCard[] = CALCS.map((c) => ({ id: c.id, name: c.name, asks: c.asks, group: c.group, href: hrefOf(c), words: `${c.name} ${c.asks} ${c.also ?? ""}`.toLowerCase() }));

export default function CalculatorsPage() {
  return (
    <main>
      <div className="page-head !mb-4">
        <h1 className="t-hero">Calculators</h1>
        <p className="mt-1.5 text-sm t-mid">{CALCS.length} money questions, each answered with a picture. What you type stays on your device.</p>
      </div>
      <CalcHub cards={CARDS} groups={CALC_GROUPS} />
      <PageFooter page="calculators" />
    </main>
  );
}
