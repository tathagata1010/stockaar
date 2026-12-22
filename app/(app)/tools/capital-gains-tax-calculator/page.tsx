import Link from "next/link";
import { CapitalGainsCalculator } from "@/components/calculators/CapitalGainsCalculator";
import { PageFooter } from "@/components/PageFooter";

export const metadata = {
  title: "Capital Gains Tax Calculator for Shares (STCG and LTCG)",
  description:
    "Estimate short-term (20%) and long-term (12.5%) capital gains tax on listed Indian shares, with the ₹1.25 lakh exemption and cess.",
  alternates: { canonical: "/tools/capital-gains-tax-calculator" },
};

export default function CapitalGainsCalculatorPage() {
  return (
    <main className="space-y-8">
      <div>
        <h1 className="t-hero">Capital gains tax calculator</h1>
        <p className="mt-2 max-w-2xl text-sm t-mid">
          Estimate the tax on selling listed Indian shares, using the rates for sales on or after 23 July 2024.
        </p>
      </div>
      <CapitalGainsCalculator />
      <article className="max-w-3xl space-y-6 text-sm leading-relaxed t-mid">
        <section>
          <h2 className="t-h2 text-fg">Short term or long term</h2>
          <p className="mt-2">
            Listed shares held for 12 months or less are short term and taxed at 20%. Shares held for more than 12
            months are long term and taxed at 12.5%.
          </p>
        </section>
        <section>
          <h2 className="t-h2 text-fg">The ₹1.25 lakh exemption</h2>
          <p className="mt-2">
            The first ₹1.25 lakh of long-term gains on listed equity in a financial year is exempt. It covers all your
            eligible sales together, so enter any amount you have already used. It does not apply to short-term gains.
          </p>
        </section>
        <section>
          <h2 className="t-h2 text-fg">What it leaves out</h2>
          <p className="mt-2">
            The estimate assumes securities transaction tax was paid. It excludes surcharge, set-off of other losses,
            and the adjustment residents can make when other income is below the basic exemption limit. Rates were last
            checked in December 2026. Confirm your figures with a chartered accountant, and see the{" "}
            <Link href="/learn/tax-on-stock-gains-india" className="text-brand underline">full tax guide</Link>.
          </p>
        </section>
      </article>
      <PageFooter kind="market" page="tax" />
    </main>
  );
}
