import { Growth } from "@/components/ui/StockCells";
import { Panel } from "@/components/ui/Panel";
import type { Fundamentals } from "@/lib/fundamentals";
import { formatMoney } from "@/lib/utils";

/** The past twelve months in four figures. */
export function Financials({ f }: { f: Fundamentals }) {
  const num = (v: number | undefined | null) => (Number.isFinite(v) ? (v as number) : null);
  const [sales, ebitda, profit, margin] = [num(f.revenueTTM), num(f.ebitdaTTM), num(f.netIncomeTTM), num(f.profitMargin)];
  if (sales === null && ebitda === null && profit === null) return null;
  const money = (v: number | null) => (v === null ? "—" : formatMoney(v, f.currency));
  const growth = (v?: number) => (num(v) === null ? null : <><Growth value={v! * 100} /> on a year ago</>);
  const items: { name: string; value: string; sub: React.ReactNode }[] = [
    { name: "Sales", value: money(sales), sub: growth(f.revenueGrowth) },
    { name: "Net profit", value: money(profit), sub: growth(f.earningsGrowth) },
    { name: "Before interest, tax and wear", value: money(ebitda), sub: "Often called EBITDA" },
    { name: "Kept from ₹100 of sales", value: margin === null ? "—" : `${margin < 0 ? "−" : ""}₹${Math.abs(margin * 100).toFixed(1)}`, sub: "Net profit margin" },
  ];
  return (
    <Panel title="Past twelve months" lead="Growth is for the latest quarter">
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {items.map((i) => (
          <div key={i.name} className="rounded-lg border border-hairline bg-card-2 p-3">
            <dt className="text-xs t-muted">{i.name}</dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums leading-6">{i.value}</dd>
            {i.sub && <dd className="mt-0.5 t-caption">{i.sub}</dd>}
          </div>
        ))}
      </dl>
    </Panel>
  );
}
