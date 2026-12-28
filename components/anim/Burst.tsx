const COLOURS = ["--mark", "--d-1", "--d-2", "--d-3", "--d-4"];

/** Dots flying off whatever it sits on, once. For something won or kept, never for a price. The parent is `relative`. */
export function Burst({ n = 16, far = 44, late = 0 }: { n?: number; far?: number; /** Milliseconds before it goes off. */ late?: number }) {
  return (
    <span aria-hidden className="burst">
      {Array.from({ length: n }, (_, i) => <i key={i} style={{ ["--a" as string]: `${(i * 360) / n + (i % 2) * 7}deg`, ["--far" as string]: `${far * (i % 3 === 0 ? 1.25 : i % 3 === 1 ? 1 : 0.8)}px`, ["--c" as string]: `var(${COLOURS[i % COLOURS.length]})`, ["--late" as string]: `${late + (i % 4) * 30}ms` }} />)}
    </span>
  );
}
