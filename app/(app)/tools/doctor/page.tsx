import { PortfolioDoctor } from "@/components/doctor/PortfolioDoctor";
import { PageFooter } from "@/components/PageFooter";
import { AppShell } from "@/components/shell/AppShell";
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

      <PageFooter page="doctor" />
    </AppShell>
  );
}
