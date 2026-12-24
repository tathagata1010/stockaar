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

  // One column a year, so the point where growth overtakes what was put in can be seen.
  const byYear = result && y >= 1 ? Array.from({ length: Math.floor(y) }, (_, i) => sipFutureValue({ monthly: m, lumpsum: l, annualRatePct: r, years: i + 1, stepUpPct: s })) : [];
  const most = Math.max(...byYear.map((b) => b.value), 1), over = byYear.findIndex((b) => b.gain > b.invested);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="card grid gap-4 p-5 sm:grid-cols-2">
        <Field label="Monthly SIP (₹)" value={monthly} onChange={setMonthly} />
        <Field label="One-time amount today (₹)" value={lumpsum} onChange={setLumpsum} />
        <Field label="Assumed return (% a year)" value={rate} onChange={setRate} />
        <Field label="Years" value={years} onChange={setYears} />
        <Field label="Yearly SIP increase (%)" value={step} onChange={setStep} />
      </div>
      <div className="card p-5" aria-live="polite">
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
        {byYear.length > 1 && (
          <figure className="mt-4">
            <div aria-hidden className="flex h-36 items-end gap-[3px]">
              {byYear.map((b, i) => (
                <span key={i} title={`Year ${i + 1}: ${rupees(b.value)}`} className="col-in flex h-full flex-1 flex-col justify-end gap-px" style={{ ["--i" as string]: i / 2 }}>
                  <span className="rounded-t-[3px] bg-d2" style={{ height: `${(b.gain / most) * 100}%` }} />
                  <span className="bg-d1" style={{ height: `${(b.invested / most) * 100}%` }} />
                </span>
              ))}
            </div>
            <figcaption className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs t-muted">
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-2.5 rounded-[3px] bg-d1" />You invest</span>
              <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-2.5 rounded-[3px] bg-d2" />Growth</span>
              <span>{over >= 0 ? `Growth passes what you put in during year ${over + 1}` : `Year 1 to year ${byYear.length}`}</span>
            </figcaption>
          </figure>
        )}
        <p className="mt-4 text-xs t-muted">
          This uses a rate you assume. It is not a forecast. Real returns vary every year and can be negative.
        </p>
      </div>
    </div>
  );
}
