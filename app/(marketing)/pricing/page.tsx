import Link from "next/link";
import { Check, ArrowRight } from "lucide-react";
import { APP_NAME, PLANS } from "@/lib/constants";
import { SCANS } from "@/lib/scans";
import { FILTERS } from "@/lib/screen";

export const revalidate = 3600;

export const metadata = {
  title: "Pricing: Free Now, Pro Later",
  description: `Everything on ${APP_NAME} is free today, and market pages need no login. A Pro plan at ₹299 a month is planned for people who need more alerts and a longer watchlist.`,
  alternates: { canonical: "/pricing" },
  openGraph: {
    title: `${APP_NAME} pricing`,
    description: "Everything is free today. Pro is planned at ₹299 a month.",
    url: "/pricing",
  },
  keywords: ["stock screener India price", "best stock app India", "NSE app subscription", "Indian stock app pricing"],
};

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
        <p className="mt-3 max-w-2xl text-sm text-muted md:text-base">
          Everything is free today, and market pages need no login. Pro will come later for people who need more room. Nobody is charged until they choose it.
        </p>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        {/* Free card */}
        <div className="surface-strong relative p-6">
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
            className="mt-5 inline-flex w-full items-center justify-center rounded-xl border border-border-strong bg-card px-4 py-2.5 text-sm font-medium transition-colors hover:border-brand/50"
          >
            Start free
          </Link>
          <ul className="mt-6 space-y-3">
            {FREE_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2 text-sm">
                <Check className="mt-0.5 h-4 w-4 flex-none text-brand" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Pro card */}
        <div className="surface-strong relative p-6 ring-1 ring-brand/40">
          <div className="chip chip-brand mb-4">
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
            <span className="chip chip-accent ml-1 align-middle text-[11px]">
              save 17%
            </span>
          </p>
          <Link
            href="/auth/signup"
            className="btn-brand mt-5 inline-flex w-full items-center justify-center gap-2"
          >
            Not on sale yet. Start free
          </Link>
          <ul className="mt-6 space-y-3">
            {PRO_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2 text-sm">
                <Check className="mt-0.5 h-4 w-4 flex-none text-brand" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section>
        <h2 className="num-display mb-4 text-2xl font-bold">
          Questions
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FAQ.map((item) => (
            <div key={item.q} className="surface p-5">
              <h3 className="text-sm font-semibold">{item.q}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="surface-strong relative overflow-hidden p-8 text-center">
        <h2 className="num-display text-2xl font-bold">
          Every feature is free right now
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-muted">
          Paid plans have not launched yet. Create an account to use everything at no cost.
        </p>
        <Link
          href="/auth/signup"
          className="btn-brand mt-5 inline-flex items-center gap-2"
        >
          Get started <ArrowRight className="h-4 w-4" />
        </Link>
      </section>
    </main>
  );
}
