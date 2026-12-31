/** One idea from each guide, drawn with dots. The figures are real: today's P/E, the law's rate, the size of an index. */
const D = ({ x, y, r = 4, c, i = 0 }: { x: number; y: number; r?: number; c: string; i?: number }) => <circle cx={x} cy={y} r={r} className={`dot-in ${c}`} style={{ ["--i" as string]: i }} />;
const T = ({ x, y, children, end }: { x: number; y: number; children: React.ReactNode; end?: boolean }) => <text x={x} y={y} textAnchor={end ? "end" : "middle"} className="fill-text-mid text-[11px]">{children}</text>;
/** `n` dots in rows of `across`, filled from the bottom, standing on `floor`. */
const pile = (n: number, x: number, floor: number, across: number, c: (i: number) => string, step = 9) => Array.from({ length: n }, (_, i) => <D key={`${x}-${i}`} x={x + (i % across) * step} y={floor - Math.floor(i / across) * step} r={step * 0.4} c={c(i)} i={i / 6} />);

export function GuidePicture({ slug, pe, alone = false }: { slug: string; pe: number | null; /** On its own page, not at the top of a card. */ alone?: boolean }) {
  const cost = pe ? Math.round(pe) : null;
  const art: Record<string, [string, React.ReactNode] | undefined> = {
    "getting-started-indian-stock-market": ["Four steps, one at a time", [0, 1, 2, 3].flatMap((k) => Array.from({ length: k + 1 }, (_, j) => <D key={`${k}-${j}`} x={94 + k * 44} y={78 - j * 17} r={6.5} c={j === k ? "fill-mark" : "fill-border-strong"} i={k * 3 + j} />))],
    "pe-ratio-explained": cost ? [`The Nifty 50 today: ₹${cost} paid for ₹1 of yearly profit`, <>{pile(cost, 60, 74, 10, () => "fill-d1", 11)}{pile(1, 222, 74, 1, () => "fill-mark", 11)}<T x={110} y={94}>₹{cost} of price</T><T x={222} y={94}>₹1 of profit</T></>] : undefined,
    "reading-a-company-balance-sheet": ["What it owns is always what it owes plus what is its own", <>{pile(40, 62, 74, 8, () => "fill-d1", 10)}{pile(40, 186, 74, 8, (i) => (i < 24 ? "fill-d2" : "fill-d3"), 10)}<text x={159} y={58} textAnchor="middle" className="fill-text-muted text-[18px]">=</text><T x={97} y={94}>Owns</T><T x={221} y={94}>Owes, and its own</T></>],
    "sip-vs-lumpsum": ["The same money, all at once or a little each month", <>{pile(24, 62, 74, 6, () => "fill-d3", 11)}{Array.from({ length: 12 }, (_, m) => <g key={m}><D x={176 + m * 9} y={74} r={3.6} c="fill-d1" i={m} /><D x={176 + m * 9} y={64} r={3.6} c="fill-d1" i={m} /></g>)}<T x={90} y={94}>One day</T><T x={226} y={94}>Twelve months</T></>],
    "tax-on-stock-gains-india": ["Held over a year, ₹12.50 of each ₹100 gained past the limit is tax", Array.from({ length: 100 }, (_, i) => <D key={i} x={70 + (i % 20) * 9.6} y={30 + Math.floor(i / 20) * 12} r={4} c={i % 20 < 2 || (i % 20 === 2 && i < 50) ? "fill-d3" : "fill-border-strong"} i={i / 8} />)],
    "understanding-nifty-and-sensex": ["50 companies, or 30, stand for the whole market", <>{pile(50, 62, 74, 10, () => "fill-d1", 10)}{pile(30, 196, 74, 6, () => "fill-d2", 10)}<T x={107} y={94}>Nifty 50</T><T x={221} y={94}>Sensex 30</T></>],
  };
  const made = art[slug];
  if (!made) return null;
  return (
    <figure className={alone ? "card mt-6 px-4 pb-4 pt-2 sm:py-6" : "-mx-5 -mt-5 mb-4 rounded-t-[inherit] border-b border-hairline bg-bg-2/60 px-4 pb-3 pt-1"}>
      <svg aria-hidden viewBox="0 0 320 100" className={`mx-auto w-full ${alone ? "max-w-[520px]" : "h-[104px] max-w-[340px]"}`}>{made[1]}</svg>
      <figcaption className={`text-center leading-snug t-mid ${alone ? "text-sm" : "text-xs"}`}>{made[0]}</figcaption>
    </figure>
  );
}
