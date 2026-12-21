"use client";

import { useState } from "react";
import { sipFutureValue } from "@/lib/calculators";
import { Field, Line, rupees } from "./parts";

export function SipCalculator() {
  const [monthly, setMonthly] = useState("10000");
  const [lumpsum, setLumpsum] = useState("0");
  const [rate, setRate] = useState("12");
  const [years, setYears] = useState("10");
  const [step, setStep] = useState("0");

  const [m, l, r, y, s] = [monthly, lumpsum, rate, years, step].map((v) => Number(v || 0));
  const valid = [m, l, r, y, s].every((n) => Number.isFinite(n) && n >= 0) && y <= 50 && r <= 50 && s <= 50;
  const result = valid ? sipFutureValue({ monthly: m, lumpsum: l, annualRatePct: r, years: y, stepUpPct: s }) : null;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="surface grid gap-4 p-5 sm:grid-cols-2">
        <Field label="Monthly SIP (₹)" value={monthly} onChange={setMonthly} />
        <Field label="One-time amount today (₹)" value={lumpsum} onChange={setLumpsum} />
        <Field label="Assumed return (% a year)" value={rate} onChange={setRate} />
        <Field label="Years" value={years} onChange={setYears} />
        <Field label="Yearly SIP increase (%)" value={step} onChange={setStep} />
      </div>
      <div className="surface p-5" aria-live="polite">
        {result ? (
          <dl>
            <Line label="You invest" value={rupees(result.invested)} />
            <Line label="Growth" value={rupees(result.gain)} />
            <Line label="Estimated value" value={rupees(result.value)} strong />
          </dl>
        ) : (
          <p className="text-sm text-danger">
            Use up to 50 years, a return up to 50% and a yearly increase up to 50%.
          </p>
        )}
        <p className="mt-4 text-xs t-muted">
          This uses a rate you assume. It is not a forecast. Real returns vary every year and can be negative.
        </p>
      </div>
    </div>
  );
}
