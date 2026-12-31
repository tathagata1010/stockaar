import Link from "next/link";
import { Check } from "lucide-react";
import { PlanDots } from "@/components/PlanDots";
import { APP_NAME, PLANS } from "@/lib/constants";
import { SCANS } from "@/lib/scans";
import { FILTERS } from "@/lib/screen";
import { preview } from "@/lib/seo";

export const revalidate = 3600;

export const metadata = preview({
  title: "Pricing: Free Now, Pro Later",
  description: `Everything on ${APP_NAME} is free today, and market pages need no login. A Pro plan at ₹299 a month is planned for people who need more alerts and a longer watchlist.`,
  alternates: { canonical: "/pricing" },
  keywords: ["stock screener India price", "best stock app India", "NSE app subscription", "Indian stock app pricing"],
});

const FREE_FEATURES = [
  `${SCANS.length} scans, with rules and track records`,
  `Screener with ${FILTERS.length} filters, and typed search`,
  "Market map, market health, results and announcements",
  "Checks, charts and figures for 750 companies",
  "Returns, tax and SIP calculators",
  "A free account adds a watchlist of 15 stocks, 15 email alerts, AI summaries and the research assistant",
];

const PRO_FEATURES = [
  "Everything in Free",
  "Unlimited watchlist",
  "Unlimited alerts",
  "Higher daily limits on AI summaries and the research assistant",
  "Replies to support email first",
];

const FAQ = [
  {
    q: "Can I cancel anytime?",
    a: "Yes. Cancel from your account page, and you keep Pro until the end of your current billing period. No pro-rata refund.",
  },
  {
    q: "Which payment methods are supported?",
    a: `When Pro launches, Razorpay will handle payments: UPI, cards (Visa / Mastercard / RuPay), netbanking and wallets. We never see your card number.`,
  },
  {
    q: "Is the data real-time?",
    a: "No. Prices come from Yahoo Finance and can be delayed by about 15 minutes. Do not use them to time trades.",
  },
  {
    q: "Do you offer refunds?",
    a: "Within 7 days of your first charge if the product is unused, and for billing errors. See the Refund Policy for details.",
  },
  {
    q: "Are you SEBI registered?",
    a: `No. ${APP_NAME} provides analytics and data for informational purposes only. Nothing on the platform is investment advice. Consult a SEBI-registered advisor before transacting.`,
  },
  {
    q: "Will my price be locked in?",
    a: "Yes. Annual subscribers lock in ₹2,999/yr for as long as the subscription renews uninterrupted.",
  },
];

export default function PricingPage() {
  return (
    <main className="space-y-8">
      <section className="page-head">
        <h1 className="t-hero">Pricing</h1>
        <p className="mt-2 max-w-3xl text-lg leading-relaxed">
          Everything is free today, and market pages need no login.<span className="max-sm:hidden"> Pro will come later for people who need more room. Nobody is charged until they choose it.</span>
        </p>
      </section>

      <PlanDots free={PLANS.free.maxWatchlistItems} />

      <section className="grid gap-5 md:grid-cols-2">
        {/* Free card */}
        <div className="card p-5 sm:p-6">
          <div className="chip mb-4">Free</div>
          <div className="num-display flex items-baseline gap-1 text-4xl font-bold tabular-nums">
            ₹{PLANS.free.priceMonthly}
            <span className="text-base font-normal text-muted">/mo</span>
          </div>
          <p className="mt-2 text-sm text-muted">
            Open now. An account is only needed for personal features.
          </p>
          <Link
            href="/auth/signup"
            className="btn-brand mt-5 w-full"
          >
            Start free
          </Link>
          <ul className="mt-6 space-y-3">
            {FREE_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2 text-sm">
                <Check className="mt-0.5 h-4 w-4 flex-none text-d3" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Pro card */}
        <div className="card p-5 sm:p-6">
          <div className="chip mb-4">
            Coming soon
          </div>
          <div className="num-display flex items-baseline gap-1 text-4xl font-bold tabular-nums">
            ₹{PLANS.pro_monthly.priceMonthly}
            <span className="text-base font-normal text-muted">/mo</span>
          </div>
          <p className="mt-2 text-sm text-muted">
            or{" "}
            <span className="font-medium text-fg tabular-nums">
              ₹{PLANS.pro_annual.priceAnnual?.toLocaleString("en-IN")}
            </span>
            /yr{" "}
            <span className="chip chip-accent ml-1 align-middle text-mini">
              save 17%
            </span>
          </p>
          <Link
            href="/auth/signup"
            className="btn-ghost mt-5 w-full"
          >
            Not on sale yet. Start free
          </Link>
          <ul className="mt-6 space-y-3">
            {PRO_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2 text-sm">
                <Check className="mt-0.5 h-4 w-4 flex-none text-d3" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section>
        <h2 className="mb-3 t-h2">
          Questions
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FAQ.map((item) => (
            <div key={item.q} className="card p-5">
              <h3 className="text-sm font-semibold">{item.q}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
