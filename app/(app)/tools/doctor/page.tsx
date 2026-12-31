import { PortfolioDoctor } from "@/components/doctor/PortfolioDoctor";
import { Regroup } from "@/components/anim/Regroup";
import { PageFooter } from "@/components/PageFooter";
import { AppShell } from "@/components/shell/AppShell";
import { exampleBasket } from "@/lib/regroup";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Portfolio Doctor: Find Weak Spots in Your Holdings",
  description:
    "Add a screenshot or file from Zerodha, Groww, Upstox or Angel One and see where your portfolio is concentrated, tilted or weak, in plain words.",
  alternates: { canonical: "/tools/doctor" },
});

export default function DoctorPage() {
  return (
    <AppShell>
      <section className="page-head">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="t-hero">
              Portfolio Doctor
            </h1>
            <p className="mt-1 text-sm t-mid">
              Add a screenshot or file of your holdings.<span className="max-sm:hidden"> It looks for too much in one place and for weak companies, and explains both in plain words.</span>
            </p>
          </div>
        </div>
      </section>

      <PortfolioDoctor />

      <section aria-labelledby="example" className="card mt-6 p-4 sm:p-5">
        <h2 id="example" className="t-h3">What it looks for, on a made-up basket</h2>
        <p className="mb-3 mt-0.5 text-sm t-mid">Every ₹100 of it, a dot for each rupee.</p>
        <Regroup data={exampleBasket()} label="Look at it" className="h-[204px]" hint="Tap a dot to see whose rupee it is. An example, not a suggestion." />
      </section>

      <PageFooter page="doctor" />
    </AppShell>
  );
}
