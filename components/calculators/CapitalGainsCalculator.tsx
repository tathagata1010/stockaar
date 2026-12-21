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
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="surface grid gap-4 p-5 sm:grid-cols-2">
        <Field label="Buy price (₹ per share)" value={v.buyPrice} onChange={set("buyPrice")} />
        <Field label="Sell price (₹ per share)" value={v.sellPrice} onChange={set("sellPrice")} />
        <Field label="Buy date" type="date" value={v.buyDate} onChange={set("buyDate")} />
        <Field label="Sell date" type="date" value={v.sellDate} onChange={set("sellDate")} />
        <Field label="Quantity" value={v.quantity} onChange={set("quantity")} />
        <Field label="Brokerage and charges, not STT (₹)" value={v.charges} onChange={set("charges")} />
        <Field label="Exemption already used this year (₹)" value={v.exemptionUsed} onChange={set("exemptionUsed")} />
      </div>
      <div className="surface p-5" aria-live="polite">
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
      </div>
    </div>
  );
}
