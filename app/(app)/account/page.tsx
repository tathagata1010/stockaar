import { redirect } from "next/navigation";
import Link from "next/link";
import { Bell, ListChecks, Lock, ShieldCheck } from "lucide-react";
import { pageUser } from "@/lib/auth/user";
import { hasPassword, codeFactor, signedInRecently } from "@/lib/auth/who";
import { CONTACT_EMAIL, PLANS, type PlanId } from "@/lib/constants";
import { isRazorpayConfigured } from "@/lib/razorpay";
import { CancelButton } from "@/components/CancelButton";
import { PricingSection } from "@/components/PricingSection";
import { UsageMeter } from "@/components/UsageMeter";
import { ProFeatureGrid, PRO_FEATURES, MissingOutBanner } from "@/components/ProFeatureGrid";
import { cn } from "@/lib/utils";
import { DataControls } from "@/components/DataControls";
import { SecurityCard } from "@/components/account/SecurityCard";
import { AppShell } from "@/components/shell/AppShell";

export const dynamic = "force-dynamic";

// TEMP: app is free-for-all while Pro launch is pending. Set to false to bring back upgrade CTAs.
const PRO_PAUSED = true;

export default async function AccountPage() {
  const me = await pageUser("/account");
  if (!me) redirect("/auth/login?next=/account");
  const { supabase, user } = me;
  const owner = { password: hasPassword(user), twoStep: !!codeFactor(user), recent: signedInRecently(me.claims) };

  const [{ data: profile }, watchlistRes, alertsRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", user.id).single(),
    supabase.from("watchlist_items").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("alerts").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "active"),
  ]);

  const plan = (profile?.plan ?? "free") as PlanId;
  const planMeta = PLANS[plan];
  const isPro = plan !== "free";
  const status = profile?.subscription_status as string | null;
  const periodEnd = profile?.current_period_end ? new Date(profile.current_period_end) : null;
  const memberSince = profile?.created_at ? new Date(profile.created_at) : null;
  const rzpReady = isRazorpayConfigured();

  const watchlistCount = watchlistRes.count ?? 0;
  const alertCount = alertsRes.count ?? 0;
  const lockedFeatureCount = PRO_FEATURES.filter((f) => f.proOnly).length;

  return (
    <AppShell>
      <div className="space-y-4">
      <AccountHeader
        email={user.email ?? ""}
        plan={plan}
        memberSince={memberSince}
      />

      {!isPro && !PRO_PAUSED && <MissingOutBanner count={lockedFeatureCount} />}

      <UsageSection
        plan={plan}
        watchlistCount={watchlistCount}
        alertCount={alertCount}
      />

      {isPro && (
        <SubscriptionSection
          plan={plan}
          status={status}
          periodEnd={periodEnd}
        />
      )}

      {!isPro && !PRO_PAUSED && (
        <section>
          <h2 className="mb-3 t-h2">What Pro adds</h2>
          <ProFeatureGrid isPro={false} />
        </section>
      )}

      {!isPro && !PRO_PAUSED && (
        <PricingSection
          mode="checkout"
          email={user.email ?? undefined}
          rzpReady={rzpReady}
          headline="Pro"
          sub="More room for people who follow many stocks. Cancel any time."
          showFree={false}
          className="!py-10"
        />
      )}

      {!isPro && !PRO_PAUSED && <UpgradeFAQ />}

      <SecurityCard email={user.email ?? ""} owner={owner} />

      <DataControls owner={owner} />

      <LegalFooter />
      </div>
    </AppShell>
  );
}

/* -------------------- Header -------------------- */

function AccountHeader({
  email, plan, memberSince,
}: {
  email: string;
  plan: PlanId;
  memberSince: Date | null;
}) {
  const isPro = plan !== "free";
  return (
    <section className="page-head flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="t-hero">Your account</h1>
        <p className="mt-1 text-sm t-mid">
          {email}{memberSince && <span className="t-muted">, here since {memberSince.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</span>}
        </p>
      </div>
      {isPro ? <span className="chip">{PLANS[plan].name}</span>
        : PRO_PAUSED ? <span className="chip chip-accent">Everything is free right now</span>
        : <Link href="#pricing" className="btn-brand">Get Pro for ₹299 a month</Link>}
    </section>
  );
}

/* -------------------- Usage -------------------- */

function UsageSection({
  plan, watchlistCount, alertCount,
}: { plan: PlanId; watchlistCount: number; alertCount: number }) {
  const limits = PLANS[plan];
  return (
    <section aria-label="What you use">
      <div className="grid gap-4 sm:grid-cols-2">
        <UsageMeter label="Stocks on your watchlist" used={watchlistCount} limit={limits.maxWatchlistItems} href="/watchlist" action={watchlistCount ? "Open your watchlist" : "Add your first stock"} icon={<ListChecks className="h-5 w-5" />} tint="var(--t-sea)" />
        <UsageMeter label="Active price alerts" used={alertCount} limit={limits.maxAlerts} href="/alerts" action={alertCount ? "Manage alerts" : "Set your first alert"} icon={<Bell className="h-5 w-5" />} tint="var(--t-sun)" />
      </div>
      {plan === "free" && !PRO_PAUSED && (watchlistCount >= 3 || alertCount >= 3) && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/5 px-5 py-4">
          <div className="flex items-center gap-3">
            <Lock className="h-4 w-4 text-danger" />
            <div className="text-sm">
              <span className="font-semibold">You&apos;ve hit your free limit.</span>{" "}
              <span className="text-muted">Add more by going Pro — instant unlock.</span>
            </div>
          </div>
          <Link href="#pricing" className="btn-brand whitespace-nowrap px-4 py-2 text-xs">
            Go Pro →
          </Link>
        </div>
      )}
    </section>
  );
}

/* -------------------- Subscription details (Pro only) -------------------- */

function SubscriptionSection({
  plan, status, periodEnd,
}: { plan: PlanId; status: string | null; periodEnd: Date | null }) {
  const cancelled = status === "cancelled";
  return (
    <section>
      <div className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/15 text-accent">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold">{PLANS[plan].name}</div>
              <div className="text-xs text-muted">Managed by Razorpay</div>
            </div>
          </div>
          <span
            className={cn(
              "chip",
              cancelled ? "chip-warning" : "chip-accent",
            )}
          >
            {cancelled ? "Cancelling at period end" : (status ?? "Active")}
          </span>
        </div>
        <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-3">
          <Stat label="Plan" value={PLANS[plan].name} />
          <Stat label="Status" value={status ?? "active"} />
          <Stat
            label={cancelled ? "Access ends" : "Renews on"}
            value={periodEnd ? periodEnd.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—"}
          />
        </dl>
        {!cancelled && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
            <p className="max-w-md text-xs text-muted">
              Cancel anytime — you keep Pro until the end of the current period. No refunds for partial periods.
            </p>
            <CancelButton />
          </div>
        )}
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-bg-2 p-3">
      <dt className="text-[11px] font-semibold text-muted">{label}</dt>
      <dd className="mt-1 font-semibold capitalize">{value}</dd>
    </div>
  );
}

/* -------------------- Upgrade FAQ (free upsell) -------------------- */

const UPGRADE_FAQS = [
  { q: "What happens to my watchlist when I upgrade?", a: "Nothing. Your existing 3 stocks stay. You just gain the ability to add unlimited more, plus get AI Brief, Scorecard, Screener on every single one." },
  { q: "Can I downgrade later?", a: "Yes — cancel any time and you'll automatically move to Free at the end of the current cycle. Your data is preserved (you'll just be capped at 3 again)." },
  { q: "Is there a refund?", a: "We don't pro-rate refunds for partial periods, but you'll keep Pro until the period ends. See our Refund Policy." },
  { q: "What payment methods?", a: "Razorpay handles checkout — UPI, all major Indian debit/credit cards, net banking, and wallets. GST invoices issued on request." },
];

function UpgradeFAQ() {
  return (
    <section>
      <h2 className="mb-3 t-h2">Questions about Pro</h2>
      <div className="space-y-2">
        {UPGRADE_FAQS.map((f) => (
          <details key={f.q} className="card group p-4">
            <summary className="flex cursor-pointer items-center justify-between gap-4 text-sm font-semibold marker:hidden">
              {f.q}
              <span className="text-muted transition-transform group-open:rotate-90">›</span>
            </summary>
            <p className="mt-2 text-xs leading-relaxed text-muted">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/* -------------------- Misc -------------------- */

function LegalFooter() {
  return (
    <p className="pt-4 text-sm t-mid">
      Need help? Write to <a href={`mailto:${CONTACT_EMAIL}`} className="underline underline-offset-4">{CONTACT_EMAIL}</a>.{" "}
      <span className="t-muted">Payments run through Razorpay under our <Link href="/terms" className="underline underline-offset-4">Terms</Link>, <Link href="/refund-policy" className="underline underline-offset-4">Refund Policy</Link> and <Link href="/privacy" className="underline underline-offset-4">Privacy Policy</Link>. For informational purposes only. Not investment advice.</span>
    </p>
  );
}
