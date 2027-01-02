// Small flat drawings for the puzzle videos. Plain shapes with one outline, in the site's colours.
const INK = "#182642", SUN = "#ffb224", BLUE = "#2f62c4", MINT = "#cfeadb";
const art = (inside: string) => `<svg viewBox="0 0 440 480" fill="none" stroke="${INK}" stroke-width="10" stroke-linejoin="round" stroke-linecap="round" font-family="Ext, Deva, Sans" font-weight="700" text-anchor="middle">${inside}</svg>`;
const ear = Array.from({ length: 4 }, (_, i) => `<ellipse cx="${196 - i * 2}" cy="${190 + i * 34}" rx="13" ry="22" transform="rotate(-32 ${196 - i * 2} ${190 + i * 34})" fill="${SUN}"/><ellipse cx="${246 + i * 2}" cy="${190 + i * 34}" rx="13" ry="22" transform="rotate(32 ${246 + i * 2} ${190 + i * 34})" fill="${SUN}"/>`).join("");

export const DRAWN = {
  /** A house nobody has looked into yet. */
  house: art(`<path d="M70 230V450H370V230" fill="#fff"/><path d="M30 240L220 50L410 240Z" fill="${SUN}"/><text x="220" y="420" font-size="200" fill="${INK}" stroke="none">?</text>`),
  /** A bag of flour with an ear of wheat. */
  flour: art(`<path d="M70 92H370L396 440Q220 472 44 440Z" fill="#fff"/><rect x="58" y="40" width="324" height="62" rx="14" fill="${SUN}"/><path d="M220 160V330"/>${ear}<text x="220" y="414" font-size="84" fill="${INK}" stroke="none">आटा</text>`),
  /** A school notebook. */
  copy: art(`<rect x="74" y="30" width="316" height="420" rx="22" fill="${BLUE}"/><rect x="134" y="92" width="206" height="150" rx="12" fill="#fff"/><text x="237" y="190" font-size="72" fill="${INK}" stroke="none">कॉपी</text><path d="M140 306H336M140 352H336M140 398H270" stroke="#fff"/>${[80, 150, 220, 290, 360, 420].map((y) => `<path d="M46 ${y}H104" stroke="${INK}" stroke-width="16"/>`).join("")}`),
  /** A chimney of notes: what the other products earn beside the one that earns most. */
  tick: art(`<circle cx="220" cy="240" r="190" fill="${MINT}"/><path d="M130 248L196 314L318 176" stroke-width="40"/>`),
} as const;
export type Drawn = keyof typeof DRAWN;
