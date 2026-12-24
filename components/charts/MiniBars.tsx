/** Four small bars for the last four quarters. Values are -100 to 100, as a share of the largest. */
export function MiniBars({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2) return <span className="text-muted">—</span>;
  const hasLoss = values.some((v) => v < 0);
  const H = 24;
  const base = hasLoss ? H / 2 : H - 1;
  const room = hasLoss ? H / 2 - 1 : H - 2;
  return (
    <svg width={values.length * 11} height={H} role="img" aria-label={label} className="inline-block">
      {values.map((v, i) => {
        const h = Math.max(1, (Math.abs(v) / 100) * room);
        const last = i === values.length - 1;
        return (
          <rect
            key={i}
            x={i * 11 + 1}
            y={v < 0 ? base : base - h}
            width={8}
            height={h}
            className={v < 0 ? "col-in from-top fill-danger" : last ? "col-in fill-brand" : "col-in fill-border-strong"}
            style={{ ["--i" as string]: i }}
          />
        );
      })}
      {hasLoss && <line x1={0} x2={values.length * 11} y1={base} y2={base} className="stroke-border-strong" />}
    </svg>
  );
}
