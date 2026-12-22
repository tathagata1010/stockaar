import Link from "next/link";
import { SipCalculator } from "@/components/calculators/SipCalculator";
import { PageFooter } from "@/components/PageFooter";

export const metadata = {
  title: "SIP Calculator with Step-Up and Lumpsum",
  description:
    "Work out what a monthly SIP could grow to, with a yearly step-up and a one-time amount. Free, no login.",
  alternates: { canonical: "/tools/sip-calculator" },
};

export default function SipCalculatorPage() {
  return (
    <main className="space-y-8">
      <div>
        <h1 className="t-hero">SIP calculator</h1>
        <p className="mt-2 max-w-2xl text-sm t-mid">
          See what a monthly investment could become, with an optional yearly increase and a starting amount.
        </p>
      </div>
      <SipCalculator />
      <article className="max-w-3xl space-y-6 text-sm leading-relaxed t-mid">
        <section>
          <h2 className="t-h2 text-fg">How it is calculated</h2>
          <p className="mt-2">
            Each instalment is added at the start of the month and grows at one-twelfth of the yearly rate. With a
            ₹10,000 SIP for 10 years at an assumed 12%, you invest ₹12 lakh and the estimate comes to about ₹23.2 lakh.
          </p>
        </section>
        <section>
          <h2 className="t-h2 text-fg">What a step-up does</h2>
          <p className="mt-2">
            A step-up raises your SIP once a year, for example as your salary grows. Larger early instalments have
            longer to compound, so even a small yearly increase changes the result.
          </p>
        </section>
        <section>
          <h2 className="t-h2 text-fg">What it leaves out</h2>
          <p className="mt-2">
            The estimate ignores fund expenses, exit loads, tax and inflation. To estimate tax on shares, use the{" "}
            <Link href="/tools/capital-gains-tax-calculator" className="text-brand underline">
              capital gains tax calculator
            </Link>
            . To choose between investing monthly or all at once, read{" "}
            <Link href="/learn/sip-vs-lumpsum" className="text-brand underline">SIP vs lumpsum</Link>.
          </p>
        </section>
      </article>
      <PageFooter kind="market" page="sip" />
    </main>
  );
}
