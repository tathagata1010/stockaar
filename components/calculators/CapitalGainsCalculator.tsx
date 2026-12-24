"use client";

import { useState } from "react";
import { equityGainsTax } from "@/lib/calculators";
import { Field, Line, rupees } from "./parts";

export function CapitalGainsCalculator() {
  const [v, setV] = useState({
    buyPrice: "500",
    sellPrice: "900",
    quantity: "500",
    buyDate: "2025-01-15",
    sellDate: "2026-06-15",
    charges: "0",
    exemptionUsed: "0",
  });
  const set = (k: keyof typeof v) => (value: string) => setV((prev) => ({ ...prev, [k]: value }));
  const r = equityGainsTax({
    buyPrice: Number(v.buyPrice || NaN),
    sellPrice: Number(v.sellPrice || NaN),
    quantity: Number(v.quantity || NaN),
    buyDate: v.buyDate,
    sellDate: v.sellDate,
    charges: Number(v.charges || 0),
    exemptionUsed: Number(v.exemptionUsed || 0),
  });

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="card grid gap-4 p-5 sm:grid-cols-2">
        <Field label="Buy price (₹ per share)" value={v.buyPrice} onChange={set("buyPrice")} />
        <Field label="Sell price (₹ per share)" value={v.sellPrice} onChange={set("sellPrice")} />
        <Field label="Buy date" type="date" value={v.buyDate} onChange={set("buyDate")} />
        <Field label="Sell date" type="date" value={v.sellDate} onChange={set("sellDate")} />
        <Field label="Quantity" value={v.quantity} onChange={set("quantity")} />
        <Field label="Brokerage and charges, not STT (₹)" value={v.charges} onChange={set("charges")} />
        <Field label="Exemption already used this year (₹)" value={v.exemptionUsed} onChange={set("exemptionUsed")} />
      </div>
      <div className="card p-5" aria-live="polite">
        {!r.ok ? (
          <p className="text-sm text-danger">{r.error}</p>
        ) : (
          <dl>
            <Line label="Type" value={r.term === "long" ? "Long term (12.5%)" : "Short term (20%)"} />
            <Line label={r.gain < 0 ? "Loss" : "Gain"} value={rupees(Math.abs(r.gain))} />
            {r.term === "long" && <Line label="Exempt" value={rupees(r.exempt)} />}
            <Line label="Taxable gain" value={rupees(r.taxable)} />
            <Line label="Tax" value={rupees(r.tax)} />
            <Line label="Health and education cess (4%)" value={rupees(r.cess)} />
            <Line label="Estimated tax" value={rupees(r.total)} strong />
          </dl>
        )}
        {r.ok && r.gain > 0 && (
          <figure className="mt-3">
            <div aria-hidden className="flex h-3 gap-0.5 overflow-hidden rounded-full"><span className="bg-d1" style={{ flexGrow: r.gain - r.total }} /><span className="bg-d3" style={{ flexGrow: r.total }} /></div>
            <figcaption className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-2 w-2 rounded-full bg-d1" />You keep <b className="font-medium tabular-nums">{rupees(r.gain - r.total)}</b></span>
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-2 w-2 rounded-full bg-d3" />Tax takes <b className="font-medium tabular-nums">{((r.total / r.gain) * 100).toFixed(1)}%</b> of the gain</span>
            </figcaption>
          </figure>
        )}
      </div>
    </div>
  );
}
