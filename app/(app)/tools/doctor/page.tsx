import { PortfolioDoctor } from "@/components/doctor/PortfolioDoctor";
import { PageFooter } from "@/components/PageFooter";
import { Stethoscope } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Portfolio Doctor: Find Weak Spots in Your Holdings",
  description:
    "Drop a screenshot from Zerodha, Groww, Upstox or Angel One — get a brutally honest, AI-powered diagnosis of your portfolio's risks and concentration in 12 seconds.",
  alternates: { canonical: "/tools/doctor" },
};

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
              Upload a screenshot or CSV of your holdings. It looks for heavy concentration, sector tilt and weak spots, and explains them in plain English.
            </p>
          </div>
        </div>
      </section>

      <PortfolioDoctor />

      <PageFooter kind="market" page="doctor" />
    </AppShell>
  );
}
