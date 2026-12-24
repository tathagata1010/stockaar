/** Tiny price line for tables. Coloured by whether it ends above where it began. */
export function Sparkline({ points, width = 88, height = 26 }: { points: number[]; width?: number; height?: number }) {
  if (points.length < 2) return <span className="text-muted">—</span>;
  const min = Math.min(...points);
  const span = Math.max(...points) - min || 1;
  const x = (i: number) => (i / (points.length - 1)) * (width - 2) + 1;
  const y = (v: number) => height - 2 - ((v - min) / span) * (height - 4);
  const up = points[points.length - 1] >= points[0];
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`One-year price, ${up ? "up" : "down"} overall`}
      className={up ? "inline-block text-accent" : "inline-block text-danger"}
    >
      <path d={points.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("")} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" className="line-in" />
    </svg>
  );
}
