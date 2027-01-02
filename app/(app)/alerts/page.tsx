import { redirect } from "next/navigation";
import Link from "next/link";
import { pageUser } from "@/lib/auth/user";
import { isNight } from "@/lib/alerts/hours";
import { PLANS, type PlanId, isMarketOpen } from "@/lib/constants";
import { NSE_SYMBOLS } from "@/lib/nse-symbols";
import { NewAlert } from "@/components/alerts/NewAlert";
import { AlertsList } from "@/components/AlertsList";
import { StockLogo } from "@/components/StockLogo";
import { Panel } from "@/components/ui/Panel";
import { StatTile } from "@/components/ui/Visuals";
import { PageFooter } from "@/components/PageFooter";
import { pushKeys } from "@/lib/push/send";

export const dynamic = "force-dynamic";

type ActivityRow = {
  id: string;
  kind: "price" | "move" | "volume" | "news" | "filing";
  brief: string | null;
  suppressed: boolean | null;
  sent_at: string;
  alerts: { symbol: string; exchange: "NSE" | "BSE" } | null;
};

function timeAgo(iso: string): string {
  const ms = Date.now() - Date.parse(iso);
  const m = Math.floor(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const KIND_LABEL: Record<ActivityRow["kind"], string> = { price: "Price reached", move: "Big move", volume: "Heavy volume", news: "News", filing: "Filing" };

export default async function AlertsPage({ searchParams }: { searchParams: Promise<{ symbol?: string | string[] }> }) {
  const asked = [(await searchParams).symbol].flat()[0]?.toUpperCase(), symbol = NSE_SYMBOLS.find((s) => s.symbol === asked)?.symbol;
  const me = await pageUser(symbol ? `/alerts?symbol=${encodeURIComponent(symbol)}` : "/alerts");
  if (!me) redirect("/auth/login?next=/alerts");
  const { supabase, user } = me;

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [{ data: profile }, { data: alerts }, { data: activity }, { count: sent7d }] = await Promise.all([
    supabase.from("profiles").select("plan").eq("user_id", user.id).single(),
    supabase
      .from("alerts")
      .select("id, symbol, exchange, label, triggers, status, last_notified_at, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("alert_notifications")
      .select("id, kind, brief, suppressed, sent_at, alerts!inner(symbol, exchange, user_id)")
      .eq("alerts.user_id", user.id)
      .eq("suppressed", false)
      .order("sent_at", { ascending: false })
      .limit(10),
    supabase
      .from("alert_notifications")
      .select("id, alerts!inner(user_id)", { count: "exact", head: true })
      .eq("alerts.user_id", user.id)
      .eq("suppressed", false)
      .gte("sent_at", sevenDaysAgo),
  ]);

  const plan = (profile?.plan ?? "free") as PlanId;
  const max = PLANS[plan].maxAlerts;
  const active = (alerts ?? []).filter((a) => a.status === "active").length;
  const atLimit = active >= max, push = !!pushKeys();
  const open = isMarketOpen();
  const recent = (activity ?? []) as unknown as ActivityRow[];

  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Alerts</h1>
        <p className="mt-1 max-w-2xl text-sm t-mid">Choose a stock and what you want to hear about. We email you soon after it happens, with two or three lines on what changed{push && <>, and can <a href="#phone" className="underline underline-offset-4">tell your phone too</a></>}.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile value={active} label="Watching now" note={Number.isFinite(max) ? `Your plan allows ${max}` : "No limit on your plan"} />
        <StatTile value={sent7d ?? 0} label="Sent this week" note="At most one message on price or volume and one on news or filings, from each alert every six hours" />
        <StatTile value={open ? "On" : "Paused"} label="Price checks" note="Every 15 minutes on trading days, 9:38 am to 3:23 pm" />
        <StatTile value={isNight() ? "Paused" : "On"} label="News and filings" note="At least every half hour, 8:38 am to 9:08 pm, weekends too. Later ones are sent in the morning" />
      </div>

      <section className="mt-4">
        <NewAlert disabled={atLimit} symbol={symbol} first={!alerts?.length} push={push} />
      </section>

      {recent.length > 0 && (
        <Panel title="Sent to you lately" className="mt-4">
          <ul className="-my-1 divide-y divide-hairline">
            {recent.map((n) => (
              <li key={n.id} className="flex items-start gap-3 py-3 text-sm">
                {n.alerts && <StockLogo symbol={n.alerts.symbol} size="xs" />}
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">{n.alerts && <Link href={`/stock/${encodeURIComponent(n.alerts.symbol)}`} className="font-medium hover:underline">{n.alerts.symbol}</Link>}<span className="chip">{KIND_LABEL[n.kind]}</span></span>
                  {n.brief && <span className="mt-1 block t-mid">{n.brief}</span>}
                </span>
                <span className="shrink-0 text-xs t-muted">{timeAgo(n.sent_at)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <section className="mt-8">
        <h2 className="mb-3 t-h2">Your alerts</h2>
        <AlertsList alerts={(alerts ?? []) as never} />
      </section>

      <PageFooter page="alerts" />
    </main>
  );
}
