"use client";

export const rupees = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

export function Field({
  label,
  value,
  onChange,
  type = "number",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: "number" | "date";
}) {
  const isNumber = type === "number";
  return (
    <label className="block text-sm">
      <span className="t-mid">{label}</span>
      <input
        type={type}
        min={isNumber ? 0 : undefined}
        step={isNumber ? "any" : undefined}
        inputMode={isNumber ? "decimal" : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-md border border-border bg-card px-3 py-2 tabular-nums outline-none focus:border-brand"
      />
    </label>
  );
}

export function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      className={`flex items-baseline justify-between gap-4 border-b border-hairline py-2.5 last:border-0 ${
        strong ? "text-lg font-bold" : "text-sm"
      }`}
    >
      <dt className={strong ? "" : "t-mid"}>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
