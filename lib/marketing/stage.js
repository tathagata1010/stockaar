// The stage the videos are played on. Runs in the browser that draws them: film.ts puts
// the timeline in D and calls seek(seconds) for every frame, so a frame depends on nothing
// but its time. The same two hundred dots are in every scene and fly from one picture to the
// next, in the colours of whichever scene shows them.
/* global D */
const WIDE = !!D.wide, W = WIDE ? 1920 : 1080, H = WIDE ? 1080 : 1920, N = 200;
const PW = 1080; // pictures are planned for an upright video
// In a wide one the picture stands on the right, a little smaller, and the words on the left.
const PIC = { k: 0.815, x: 992, y: -393 };
const put = (d) => (!WIDE || d.gather || (d.c === "field" && d.r === 7) ? d : { ...d, x: PIC.x + d.x * PIC.k, y: PIC.y + d.y * PIC.k, r: d.r * PIC.k });
const S = (896 - 40) / 412; // the phone's screen, compared with a real one
const TOP = 650 + 20 + 74; // where the page starts on the stage
const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const out = (x) => 1 - (1 - clamp(x)) ** 3;
const soft = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
/** Shoots a little past its place and settles, like a spring. */
const spring = (x) => (x <= 0 ? 0 : x >= 1.6 ? 1 : 1 - Math.exp(-6.2 * x) * Math.cos(9.5 * x));
const mix = (a, b, p) => a + (b - a) * p;
const sign = (v, unit = "%") => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(1).replace(/\.0$/, "") + unit;
const num = (v, d = 0) => v.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });
const noise = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const INK = {
  ink: { field: "rgba(255,255,255,.17)", a: "#ffb224", b: "#7f8fb0", fg: "#fff", up: "#6fd6a4", down: "#ff9a93" },
  paper: { field: "rgba(24,38,66,.13)", a: "#e08c00", b: "#b9b5a9", fg: "#182642", up: "#087a48", down: "#c4262e" },
  sun: { field: "rgba(24,38,66,.17)", a: "#182642", b: "#d08c0c", fg: "#182642", up: "#065f38", down: "#a3161e" },
  blue: { field: "rgba(255,255,255,.2)", a: "#ffb224", b: "#86a6e2", fg: "#fff", up: "#a8f0cd", down: "#ffc4bf" },
  mint: { field: "rgba(24,38,66,.13)", a: "#e08c00", b: "#92bfa8", fg: "#182642", up: "#087a48", down: "#c4262e" },
  red: { field: "rgba(255,255,255,.2)", a: "#ffb224", b: "#e88f8f", fg: "#fff", up: "#cfeadb", down: "#fff" },
};
/** 1 on the beat, fading to 0 before the next, once the drums are in. */
const pulse = (t) => (t < D.drop - 0.02 || t > D.last + 0.3 ? 0 : Math.exp(-((t % D.beat) / D.beat) * 5));

// --- where the dots go: each picture gives every dot a place, a size and an ink ---
const FIELD = Array.from({ length: N }, (_, i) => (WIDE ? { x: 40 + (i % 20) * 96 + (Math.floor(i / 20) % 2 ? 40 : -10), y: 54 + Math.floor(i / 20) * 108, r: 7, c: "field" } : { x: 60 + (i % 10) * 107 + (Math.floor(i / 10) % 2 ? 40 : -10), y: 60 + Math.floor(i / 10) * 97, r: 7, c: "field" }));
const hidden = (d) => ({ ...d, r: 0 });
/** A letter or sign made of dots: the letter is drawn small and its filled spots are kept. */
function lettered(text, box, r) {
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }), h = 220;
  g.font = `700 ${h}px Ext, Deva, Sans`;
  const w = Math.ceil(g.measureText(text).width) + 20;
  c.width = w; c.height = h * 1.35;
  g.font = `700 ${h}px Ext, Deva, Sans`; g.textBaseline = "alphabetic"; g.fillText(text, 10, h);
  const px = g.getImageData(0, 0, c.width, c.height).data;
  // The widest spacing at which the dots are enough to fill the letter.
  for (let gap = 34; gap > 4; gap -= 0.5) {
    const at = [];
    for (let y = gap / 2, row = 0; y < c.height; y += gap * 0.87, row++) for (let x = (row % 2 ? gap : gap / 2); x < w; x += gap) if (px[(Math.floor(y) * w + Math.floor(x)) * 4 + 3] > 120) at.push([x, y]);
    if (at.length < N * 0.82 && gap > 4.5) continue;
    if (at.length > N) at.length = N;
    const xs = at.map((p) => p[0]), ys = at.map((p) => p[1]), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const k = Math.min(box.w / (x1 - x0 || 1), box.h / (y1 - y0 || 1));
    return FIELD.map((d, i) => (at[i] ? { x: box.x + (at[i][0] - x0) * k, y: box.y + (at[i][1] - y0) * k, r: r ?? gap * k * 0.4, c: i % 9 === 4 ? "a" : "fg" } : hidden(d)));
  }
  return FIELD;
}

/** A tick made of dots, five across. */
function ticked(b) {
  const turn = { x: b.x + b.w * 0.34, y: b.y + b.h }, legs = [[{ x: b.x, y: b.y + b.h * 0.56 }, turn, 0.34], [turn, { x: b.x + b.w, y: b.y }, 0.66]];
  const per = 5, gap = 21;
  return FIELD.map((_, i) => {
    const along = (Math.floor(i / per) + 0.5) / (N / per), leg = along < legs[0][2] ? 0 : 1, [p, q, share] = legs[leg], k = leg ? (along - legs[0][2]) / share : along / share;
    const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), off = ((i % per) - (per - 1) / 2) * gap;
    return { x: p.x + dx * k - (dy / d) * off, y: p.y + dy * k + (dx / d) * off, r: 8.5, c: i % 9 === 4 ? "fg" : "a" };
  });
}

function layoutOf(s) {
  if (s.show === "count" && s.of) { const g = grid(s.of), on = s.value > N ? [] : lit(s); return FIELD.map((d, i) => (i < on.length ? { ...g(on[i]), r: g.r * 1.75, c: "a" } : hidden(d))); }
  if (s.show === "count" && (s.before || "").includes("\u20b9")) return lettered("\u20b9", { x: 560, y: 1130, w: 420, h: 520 });
  if (s.show === "title" && s.sign) return lettered(s.sign, { x: 560, y: 1080, w: 420, h: 480 });
  if (s.show === "tags" && s.sign) return lettered(s.sign, { x: 560, y: 1130, w: 420, h: 520 });
  if (s.show === "tags" && s.items.length <= 3 && s.sign === undefined) return ticked({ x: 520, y: 1240, w: 440, h: 330 });
  // A line that hums along under the picture, like a voice.
  if (["ask", "cards", "wall", "tags"].includes(s.show)) return FIELD.map((_, i) => ({ x: 30 + i * 5.13, y: (s.show === "ask" ? 1440 : 1660) + Math.sin(i * 0.19) * (s.show === "ask" ? 70 : 48), r: 5 + 5 * Math.abs(Math.sin(i * 0.31)), c: i % 7 === 3 ? "a" : "b", wavy: 1 }));
  // Round the phone, like bees round a lamp.
  if (s.show === "phone") return FIELD.map((_, i) => { const a = (i / N) * Math.PI * 2, far = 1 + noise(i) * 0.22; const y = 1230 + Math.sin(a) * 760 * far;
    // The words stand above the phone, so the dots there come down to its sides.
    return { x: y < 660 ? (i % 2 ? 24 : 1056) + (noise(i + 3) - 0.5) * 60 : 540 + Math.cos(a) * 545 * far, y: y < 660 ? 700 + noise(i + 21) * 1100 : y, r: 5 + noise(i + 9) * 9, c: i % 5 === 0 ? "a" : "b", turn: 1 }; });
  if (s.show === "dots") return FIELD.map((d, i) => (i < 100 ? { x: 122 + (i % 10) * 93, y: 740 + Math.floor(i / 10) * 74, r: 27, c: i < s.up ? "up" : i < 100 - s.down ? "b" : "down" } : hidden(d)));
  if (s.show === "versus") {
    // Two blocks of a hundred. The share that did it is lit, from the bottom up.
    const block = (i, x, v, lit) => { const row = Math.floor(i / 10), col = i % 10; return { x: x + col * 41, y: 1390 - row * 41, r: 15.5, c: i < Math.round(v) ? lit : "field" }; };
    return FIELD.map((_, i) => (i < 100 ? block(i, 96, s.a.value, "a") : block(i - 100, 596, s.b.value, "fg")));
  }
  if (s.show === "coins") {
    const per = s.count > 60 ? 15 : s.count > 24 ? 10 : 8, gap = 930 / per, r = Math.min(46, gap * 0.42);
    return FIELD.map((d, i) => (i < s.count ? { x: 76 + r + (i % per) * gap, y: 900 + r + Math.floor(i / per) * gap, r, c: "coin", rupee: r > 20 } : hidden(d)));
  }
  if (s.show === "line") { const p = chart(s); return FIELD.map((d, i) => { const k = Math.round((i / (N - 1)) * (s.points.length - 1)); return { x: p.x(k), y: p.y(s.points[k]), r: 7, c: s.pct >= 0 ? "up" : "down" }; }); }
  if (s.show === "end") return FIELD.map((_, i) => ({ x: s.home.x, y: s.home.y, r: s.home.r * (0.45 + 0.5 * noise(i)), c: "a", gather: 1 }));
  return FIELD;
}
/** Every company as a dot, in rows; and which of them light up, spread out but the same every time. */
const LOW = D.disclaimer.length > 1 ? 70 : 0;
const grid = (of) => { const per = of > 500 ? 25 : of > 200 ? 20 : of > 12 ? 14 : 4, gap = 930 / per, f = (i) => ({ x: 76 + gap / 2 + (i % per) * gap, y: (of > 12 ? 960 : 1070) + LOW * 1.4 + Math.floor(i / per) * gap }); f.r = gap * 0.24; return f; };
const lit = (s) => Array.from({ length: s.of }, (_, i) => i).sort((a, b) => noise(a + 0.37) - noise(b + 0.37)).slice(0, Math.min(N, s.value));
const chart = (s) => { const lo = Math.min(...s.points), hi = Math.max(...s.points); return { x: (k) => 84 + (k / (s.points.length - 1)) * 900, y: (v) => 1430 - ((v - lo) / (hi - lo || 1)) * 520 }; };

/** A bundle of notes, seen from the side. */
function notes(g, x, y, w, h, turn, k) {
  const band = Math.min(68, w * 0.2);
  g.save(); g.translate(x, y); g.rotate(turn); g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 6); g.fillStyle = k % 2 ? "#a9d9c0" : "#cfeadb"; g.fill(); g.lineWidth = 4; g.strokeStyle = "#182642"; g.stroke();
  g.fillStyle = "#ffb224"; g.fillRect(-band / 2, -h / 2, band, h); g.strokeRect(-band / 2, -h / 2, band, h); g.restore();
}

// --- the scenes ---
const made = [];
D.scenes.forEach((s, i) => {
  const root = el("div", `scene ${s.look}`, document.body);
  // Everything of the picture goes in here; the words and the heading do not.
  root.style.display = "block"; // sizes can only be measured on something that is laid out
  const can = el("canvas", "", root);
  can.width = W; can.height = H;
  const pic = WIDE ? el("div", "pic", root) : root;
  if (WIDE) pic.style.transform = `translate(${PIC.x}px, ${PIC.y}px) scale(${PIC.k})`;
  const len = s.until - s.at, steps = [];
  const ev = s.ev;
  const head = el("div", "head", root, `<div class="brand">${D.mark}</div><div class="note">${D.disclaimer.map(esc).join("<br>")}${s.fine ? `<br>${esc(s.fine)}` : ""}</div>`);
  const page = (name) => D.takes[name];

  // The words. Titles fill the screen; elsewhere they stand above the picture.
  const full = s.show === "title", area = WIDE ? (full && s.big ? { top: 520, h: 360, w: 1720, sizes: [140, 124, 110, 98, 86] } : full ? { top: 210, h: 640, w: s.sign ? 900 : 1700, sizes: [150, 134, 120, 106, 94, 84] } : { top: 230, h: 620, w: 820, sizes: [104, 94, 84, 76, 68, 60] }) : full ? { top: s.big ? 760 : 400, h: s.big ? 640 : s.sign ? 700 : 940, sizes: [186, 168, 150, 134, 120, 106, 94] } : s.show === "end" ? { top: 330, h: 420, sizes: [124, 110, 98, 86, 76] } : { top: D.disclaimer.length > 1 && s.fine ? 322 : 284, h: 300, sizes: s.hook ? [150, 138, 126, 116, 104, 94, 84, 76, 68] : [116, 104, 94, 84, 76, 68] };
  const size = (q) => q.reduce((a, j) => a + s.words[j].text.length + 1, 0);
  const chunks = [];
  if (full) chunks.push(s.words.map((_, k) => k).slice(s.skip || 0));
  else {
    // Whole short sentences, and longer ones in even parts, so no word is left alone.
    const said = []; let cur = [];
    s.words.forEach((w, k) => { cur.push(k); if (/[.?!।]$/.test(w.text)) { said.push(cur); cur = []; } }); if (cur.length) said.push(cur);
    for (let k = said.length - 1; k > 0; k--) if (size(said[k]) < 16 && size(said[k - 1]) + size(said[k]) < 48) said.splice(k - 1, 2, [...said[k - 1], ...said[k]]);
    for (const q of said) { const parts = Math.ceil(size(q) / (WIDE ? 62 : 46)), want = size(q) / parts; let part = []; q.forEach((j) => { const n = s.words[j].text.length, together = part.length && s.words[j].star && s.words[part.at(-1)].star; if (part.length && !together && chunks.length < 99 && size(part) + n / 2 > want) { chunks.push(part); part = []; } part.push(j); }); if (part.length) chunks.push(part); }
  }
  const says = chunks.map((q) => {
    const box = el("div", "say", root); box.style.top = `${area.top}px`; if (WIDE) { box.style.left = "96px"; box.style.right = "auto"; box.style.width = `${area.w}px`; }
    const spans = q.map((j, n) => { const w = s.words[j]; const e = el("span", w.star ? "star" : "", box, `<b>${esc(w.text)}</b>`); if (w.star && s.words[q[n + 1]]?.star) e.classList.add("go"); if (w.star && n && s.words[q[n - 1]].star) e.classList.add("on"); return [e, w]; });
    for (const f of area.sizes) { box.style.fontSize = `${f}px`; if (box.offsetHeight <= area.h && spans.every(([e]) => e.offsetWidth <= (area.w ?? 930))) break; }
    if (WIDE) box.style.top = `${area.top + Math.max(0, area.h - box.offsetHeight) / 2}px`;
    return { box, spans, from: s.words[q[0]].start };
  });
  steps.push((t) => {
    let now = 0;
    says.forEach((c, k) => { if (t >= c.from - 0.07) now = k; });
    says.forEach((c, k) => {
      c.box.style.display = k === now ? "" : "none";
      if (k !== now) return;
      c.spans.forEach(([e, w], n) => { const p = spring((t - w.start + 0.07) / 0.34); const dim = s.hook ? (c === says[0] ? 0.999 : 0.45) : i || c !== says[0] ? 0 : 0.5; e.style.opacity = dim + (1 - dim) * clamp((t - w.start + 0.07) / 0.06); e.style.transform = dim ? `scale(${mix(0.94, 1, p)})` : `translateY(${(1 - p) * 46}px) scale(${mix(0.72, 1, p)}) rotate(${(1 - p) * (n % 2 ? 4 : -4)}deg)`; e.style.setProperty("--w", dim ? 1 : out((t - w.start + 0.02) / 0.16)); });
    });
  });

  if (full && s.big) {
    const b = el("div", `big ${s.big.tone || ""}`, root), text = (v) => (s.big.tone === "down" ? "\u2212" : s.big.tone === "up" ? "+" : "") + num(v, s.big.digits) + s.big.unit;
    b.textContent = text(s.big.value); b.style.top = WIDE ? "180px" : "380px"; b.style.fontSize = "340px"; if (WIDE) b.style.left = "90px";
    b.style.fontSize = `${Math.min(340, (340 * (WIDE ? 1700 : 940)) / b.offsetWidth)}px`;
    // The true figure from the first frame, which networks also use as the cover.
    steps.push((t) => { b.style.transform = `scale(${mix(0.8, 1, spring(t / 0.5)) * (1 + 0.02 * pulse(s.at + t))}) rotate(${(1 - spring(t / 0.5)) * -5}deg)`; });
  }

  if (s.show === "ask") {
    const box = el("div", "box", pic), txt = el("span", "", box), caret = el("i", "caret", box), all = [...s.text];
    box.style.top = "700px"; txt.textContent = s.text; const h = box.offsetHeight; box.style.height = `${h}px`; box.style.top = `${Math.max(640, 960 - h / 2)}px`;
    const [a, b] = ev.type[0];
    steps.push((t) => { const p = i ? spring(t / 0.5) : 1; txt.textContent = all.slice(0, Math.round(all.length * (i ? clamp((t - a) / (b - a)) : 0.2 + 0.8 * clamp((t - a) / (b - a))))).join(""); caret.style.opacity = t > b && t % 0.7 > 0.35 ? 0 : 1; box.style.transform = `translateY(${(1 - p) * 500}px) rotate(${(1 - p) * 4 - 1.2 * Math.sin(t * 1.1)}deg) scale(${1 + 0.035 * clamp(t / len)})`; });
  }

  if (s.show === "wall") {
    const n = s.items.length, wall = s.items.map((x, k) => {
      const c = el("div", "chip", pic, esc(x)), w = c.offsetWidth, row = Math.floor(k / 2), y = 640 + ((row * 128) % 1010) + noise(k) * 22, x0 = k % 2 ? PW - w - 30 - noise(k + 3) * 90 : 30 + noise(k + 5) * 90;
      c.style.left = `${x0}px`; c.style.top = `${y}px`;
      return { c, tilt: (noise(k + 7) - 0.5) * 13, in: 0.06 + (ev.turn - 0.35) * (1 - (1 - k / n) ** 1.6) - (i ? 0 : 0.45), y };
    });
    const into = el("div", "box", pic, esc(s.into)); into.style.fontSize = "124px"; into.style.textAlign = "center"; into.style.fontWeight = 700; into.style.top = "0px"; into.style.top = `${1010 - into.offsetHeight / 2}px`;
    steps.push((t) => {
      const shake = Math.max(0, t / ev.turn) ** 3 * (t < ev.turn ? 1 : 0);
      wall.forEach((x, k) => { const p = spring((t - x.in) / 0.32), fall = Math.max(0, t - ev.turn - 0.012 * (n - k)); x.c.style.opacity = t < x.in ? 0 : 1; x.c.style.transform = `translate(${Math.sin(t * 38 + k) * 5 * shake}px, ${3600 * fall * fall - 260 * fall}px) scale(${mix(1.7, 1, p)}) rotate(${x.tilt + fall * (k % 2 ? 90 : -90)}deg)`; });
      const p = spring((t - ev.turn - 0.05) / 0.45); into.style.opacity = t > ev.turn + 0.05 ? 1 : 0; into.style.transform = `scale(${mix(0.3, 1, p)}) rotate(${mix(-14, -2, p)}deg)`;
    });
  }

  if (s.show === "phone") phoneScene(s, pic, len, steps, page);

  if (s.show === "cards") {
    const take = page(s.take), boxes = s.marks.map((m) => take.marks[m]), gap = 34, room = 1560 - 640;
    let k = Math.min(...boxes.map((b) => 936 / b.w), 2.9);
    const tall = boxes.reduce((a, b) => a + b.h * k, 0) + gap * (boxes.length - 1);
    // Cards that do not fit below one another are dealt like a deck, each leaving the last one's heading in sight.
    const deck = tall > room && boxes.length > 1 && boxes.every((b) => b.h * k < room * 0.62);
    if (tall > room && !deck) k *= (room - gap * (boxes.length - 1)) / (tall - gap * (boxes.length - 1));
    let y = 640 + Math.max(0, (room - Math.min(tall, room)) / 2.4);
    const cards = boxes.map((b, n) => {
      const c = el("div", "cut", pic), w = b.w * k, h = b.h * k; if (deck) y = 640 + (n * (room - boxes.at(-1).h * k)) / (boxes.length - 1); c.style.cssText = `left:${(PW - w) / 2}px;top:${y}px;width:${w}px;height:${h}px;border-radius:${Math.min(40, 15 * k)}px`;
      const im = el("img", "", c); im.src = take.image; im.style.cssText = `width:${412 * k}px;left:${-b.x * k - 4}px;top:${-b.y * k - 4}px`; y += h + gap;
      return { c, at: ev.cards[n], side: n % 2 ? 1 : -1 };
    });
    steps.push((t) => cards.forEach(({ c, at, side }, n) => { const p = spring((t - at) / 0.46), on = t >= at; c.style.opacity = on ? 1 : 0; const lead = cards.length > 1 && on && !(cards[n + 1] && t >= cards[n + 1].at) ? 1 : 0; c.style.transform = `translate(${(1 - p) * side * 700}px, ${(1 - p) * 220 + Math.sin(t * 1.3 + n) * 5}px) rotate(${(1 - p) * side * 12 + side * 0.7 * Math.sin(t * 0.9 + n * 2)}deg) scale(${mix(0.8, 1, p) * (1 + 0.03 * clamp((t - at) / len) + lead * 0.012 * pulse(s.at + t))})`; }));
  }

  if (s.show === "versus") {
    const cap = el("div", "title", pic, esc(s.title)); cap.style.top = "640px";
    const side = (x, v, cls) => { const n = el("div", "big", pic); n.style.cssText = `left:${x}px;top:800px;font-size:150px;${cls}`; const l = el("div", "title", pic, esc(v.name)); l.style.cssText = `left:${x + 6}px;right:auto;width:420px;top:1440px;font-size:44px;font-weight:700;color:var(--fg)`; return n; };
    const a = side(80, s.a, `color:${INK[s.look].a}`), b = side(580, s.b, "");
    steps.push((t) => { const p = soft((t - ev.count[0]) / (ev.count[1] - ev.count[0])); a.textContent = Math.round(s.a.value * p) + s.unit; b.textContent = Math.round(s.b.value * p) + s.unit; const k = spring((t - ev.count[1]) / 0.4); a.style.transform = `scale(${1 + 0.12 * Math.sin(Math.PI * clamp(k))})`; });
  }

  if (s.show === "tags") {
    const tags = s.items.map((x, n) => { const c = el("div", "chip tag", pic, esc(x)); for (let f = 76; f > 40 && c.offsetWidth > 930; f -= 4) c.style.fontSize = `${f}px`; return c; }), room = 150, y0 = 700 + Math.max(0, (5 - tags.length) * 45);
    tags.forEach((c, n) => { c.style.left = "72px"; c.style.top = `${y0 + n * (room + 22)}px`; });
    steps.push((t) => tags.forEach((c, n) => { const p = spring((t - ev.cards[n]) / 0.45), side = n % 2 ? 1 : -1; c.style.opacity = t >= ev.cards[n] ? 1 : 0; c.style.transform = `translate(${(1 - p) * side * 800 + Math.sin(t * 1.2 + n) * 4}px, 0) rotate(${(1 - p) * side * 14 + side * 0.8}deg) scale(${1 + 0.012 * pulse(s.at + t)})`; }));
  }

  if (s.show === "count" && s.of) {
    const g = grid(s.of);
    // More than the two hundred that fly are lit where they stand, in a sweep.
    const more = s.value > N, on = (i, t) => more && i < s.value * soft((t - 0.1) / Math.max(0.5, len * 0.6));
    s.draw = (c, t) => { for (let i = 0; i < s.of; i++) { const p = soft((t + 0.1 - (i / s.of) * 0.3) / 0.3), d = g(i), now = on(i, t); if (p <= 0) continue; c.fillStyle = now ? INK[s.look].a : INK[s.look].field; c.beginPath(); c.arc(d.x, d.y, g.r * p * (now ? 1.5 : 1), 0, 7); c.fill(); } };
  }
  if (s.show === "count") {
    const b = el("div", "big", pic), u = el("div", "title", pic, esc(s.under)), text = (v) => (s.before || "") + num(v, s.digits || 0) + (s.after || "");
    b.textContent = text(s.value); const y = s.of ? 590 + LOW : 660, most = s.of ? 250 : 330; b.style.cssText = `top:${y}px;font-size:${most}px`; b.style.fontSize = `${Math.min(most, (most * 930) / b.offsetWidth)}px`;
    u.style.top = `${y + b.offsetHeight + 24}px`; u.style.fontSize = "54px"; u.style.color = "var(--fg)";
    steps.push((t) => { const p = s.hook ? 1 : out((t - ev.count[0]) / (ev.count[1] - ev.count[0])); b.textContent = text(s.value * p); b.style.transform = `scale(${mix(0.86, 1, p) * (1 + 0.05 * Math.exp(-Math.abs(t - ev.count[1]) * 9) + 0.015 * pulse(s.at + t))})`; u.style.opacity = s.hook ? 1 : out((t - 0.4) / 0.3); if (s.hook) b.style.transform = `scale(${mix(0.55, 1, spring((t + 0.12) / 0.5)) * (1 + 0.02 * pulse(s.at + t))}) rotate(${(1 - spring((t + 0.12) / 0.5)) * -9}deg)`; });
  }

  if (s.show === "news") {
    const b = el("div", "big", pic), l = el("div", "title", pic, esc(D.says.headlines)); b.style.cssText = "top:640px;font-size:250px"; l.style.cssText += "top:905px;font-size:50px;color:var(--fg)";
    const list = s.outlets.slice(0, 4).map((o, k) => { const e = el("div", "paperclip", pic, esc(o)); e.style.top = `${1010 + k * 142}px`; return e; });
    steps.push((t) => { b.textContent = Math.round(s.count * out(t / 0.6)); list.forEach((e, k) => { const p = spring((t - 0.3 - k * 0.14) / 0.42); e.style.opacity = t > 0.3 + k * 0.14 ? 1 : 0; e.style.transform = `translateX(${(1 - p) * (k % 2 ? 700 : -700)}px) rotate(${(k % 2 ? 1 : -1) * (0.8 + (1 - p) * 8)}deg)`; }); });
  }

  if (s.show === "line") {
    const l = el("div", "title", pic, esc(s.title)), v = el("div", "big", pic); l.style.top = "610px"; l.style.color = "var(--fg)"; v.style.cssText = "top:680px;font-size:190px";
    const foot = el("div", "title", pic, `<span>${esc(s.from)}</span><span style="position:absolute;right:0">${esc(s.to)}</span>`); foot.style.top = "1470px";
    const c = chart(s), dur = Math.min(2.2, len * 0.55);
    s.draw = (g, t) => {
      const f = soft((t - 0.45) / dur) * (s.points.length - 1), k = Math.floor(f), r = f - k, ink = INK[s.look], zero = c.y(s.points[0]), col = s.pct >= 0 ? ink.up : ink.down;
      g.strokeStyle = ink.b; g.lineWidth = 4; g.setLineDash([12, 14]); g.beginPath(); g.moveTo(84, zero); g.lineTo(984, zero); g.stroke(); g.setLineDash([]);
      if (f <= 0) return;
      const x = mix(c.x(k), c.x(Math.min(k + 1, s.points.length - 1)), r), y = c.y(mix(s.points[k], s.points[Math.min(k + 1, s.points.length - 1)], r));
      g.strokeStyle = col; g.lineWidth = 13; g.lineJoin = g.lineCap = "round"; g.beginPath(); for (let j = 0; j <= k; j++) g.lineTo(c.x(j), c.y(s.points[j])); g.lineTo(x, y); g.stroke();
      const ring = (t * 1.1) % 1; g.globalAlpha = 1 - ring; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 24 + ring * 50, 0, 7); g.stroke(); g.globalAlpha = 1;
      g.fillStyle = col; g.beginPath(); g.arc(x, y, 24, 0, 7); g.fill(); g.fillStyle = ink.fg === "#fff" ? "#182642" : "#fff"; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill();
    };
    steps.push((t) => { const f = soft((t - 0.45) / dur) * (s.points.length - 1), at = s.points[Math.round(f)], pct = f >= s.points.length - 1 ? s.pct : (at / s.points[0] - 1) * 100; v.textContent = sign(pct); v.className = `big ${pct >= 0 ? "up" : "down"}`; v.style.transform = `scale(${1 + 0.06 * Math.exp(-Math.abs(t - 0.45 - dur) * 8)})`; });
  }

  if (s.show === "dots") { const l = el("div", "title", pic, `<span class="up">${s.up} ${esc(D.says.rose)}</span> &nbsp; <span class="down">${s.down} ${esc(D.says.fell)}</span>`); l.style.cssText += "top:600px;font-size:74px;font-weight:700"; }

  if (s.show === "coins") {
    const l = el("div", "title", pic, esc(s.title)), r = el("div", "big", pic); l.style.top = "610px"; r.style.cssText = "top:670px;font-size:200px";
    steps.push((t) => { r.textContent = `\u20b9${Math.max(1, Math.round(s.count * out((t - 0.1) / 1)))}`; });
  }

  if (s.show === "bars") {
    const top = WIDE ? Math.max(640, 1100 - s.rows.length * 56) : 640, cap = el("div", "title", pic, esc(s.title)); cap.style.top = `${top}px`;
    // A long figure such as +100.2% needs some of the row for itself.
    const m = (Math.max(...s.rows.map((r) => Math.abs(r.value))) || 1) * (s.rows.some((r) => sign(r.value).length > 6) ? 1.15 : 1), neg = s.rows.some((r) => r.value < 0), pos = s.rows.some((r) => r.value > 0), zero = neg && pos ? 50 : neg ? 100 : 0, span = neg && pos ? 50 : 100;
    const rows = s.rows.map((r, k) => { const e = el("div", "row", pic, `<div class="n">${esc(r.name)}</div><div class="t"><div style="background:var(--${r.value >= 0 ? "up" : "down"})"></div></div><div class="v ${r.value >= 0 ? "up" : "down"}">${sign(r.value)}</div>`); e.style.top = `${top + 90 + k * 112}px`; return [e, e.querySelector(".t div"), r.value]; });
    steps.push((t) => rows.forEach(([e, b, v], k) => { const p = spring((t - 0.12 - k * 0.1) / 0.55), w = (Math.abs(v) / m) * span * clamp(p, 0, 1.06); e.style.opacity = clamp((t - 0.08 - k * 0.1) / 0.12); e.style.transform = `translateX(${(1 - p) * -90}px)`; b.style.width = `${w}%`; b.style.left = `${v >= 0 ? zero : zero - w}%`; }));
  }


  if (s.show === "piles") {
    // A pile is this many bundles of notes at its tallest; the other amounts follow from that.
    const most = Math.max(...s.rows.flatMap((r) => [r.from, r.to])), HIGH = 24, pitch = s.rows.length > 1 ? 30 : 31, base = 1560, two = s.rows.length > 1, w = two ? 400 : 620, ink = INK[s.look];
    const piles = s.rows.map((r, n) => {
      const x = two ? 76 + n * 470 : 150, a = Math.round((r.from / most) * HIGH), b = Math.round((r.to / most) * HIGH);
      const v = el("div", "big", pic), l = el("div", "title", pic, esc(r.name)); v.style.fontSize = two ? (most >= 1e6 ? "80px" : "88px") : "150px"; v.style.left = `${x}px`; v.style.letterSpacing = "-.03em";
      l.style.cssText = `left:${x}px;right:auto;width:${two ? 440 : 860}px;top:${base + 30}px;font-size:${two ? 72 : 60}px;font-weight:700;color:var(--fg);white-space:nowrap`;
      return { r, n, x, a, b, v };
    });
    const [t0, t1] = ev.count, bundle = (g, x, y, turn, k) => notes(g, x + w / 2, y + 13, w, 26, turn, k);
    s.draw = (g, t) => {
      g.fillStyle = ink.fg; g.fillRect(two ? 60 : 110, base + 6, two ? 906 : 700, 8);
      for (const p of piles) {
        const down = p.b < p.a, moves = Math.abs(p.b - p.a) || 1;
        for (let k = 0; k < Math.max(p.a, p.b); k++) {
          const y = base - 26 - k * pitch, x = p.x + (noise(k + p.n * 31) - 0.5) * 16;
          if (k < Math.min(p.a, p.b)) { bundle(g, x, y, 0, k); continue; }
          // The top one goes first when they fly away, the lowest first when they are added.
          const turn = down ? p.a - 1 - k : k - p.a, at = t0 + (t1 - t0) * (turn / moves) * 0.92, q = t - at;
          if (down) {
            if (q <= 0) { bundle(g, x, y, 0, k); continue; }
            const side = (k + p.n) % 2 ? 1 : -1, f = q * 1.15; if (f > 1.6) continue;
            bundle(g, x + side * (520 + noise(k) * 480) * f, y - 620 * f + 1900 * f * f, side * f * (2.4 + noise(k + 9) * 2), k);
          } else if (q > -0.3) { const f = clamp((q + 0.3) / 0.3); bundle(g, x, mix(y - 900, y, f * f), (1 - f) * 0.3, k); }
        }
      }
    };
    steps.push((t) => piles.forEach((p) => {
      const q = clamp((t - t0) / (t1 - t0)), at = mix(p.r.from, p.r.to, q), tall = mix(p.a, p.b, q); p.v.textContent = "\u20b9" + num(Math.round(at / 100) * 100 === p.r.to || q < 1 ? Math.round(at / 100) * 100 : p.r.to);
      p.v.style.top = `${base - 26 - tall * pitch - (two ? 90 : 150)}px`; const end = Math.exp(-Math.abs(t - t1) * 7); p.v.style.transform = `scale(${1 + 0.07 * end})`; p.v.className = `big ${q < 1 ? "" : p.r.to >= p.r.from ? "up" : "down"}`;
    }));
    if (s.stamp) { const m = el("div", "stamp", pic, esc(s.stamp)); m.style.top = "1170px"; m.style.left = `${(PW - m.offsetWidth) / 2}px`; steps.push((t) => { const q = spring((t - ev.land) / 0.4); m.style.opacity = t > ev.land ? 1 : 0; m.style.transform = `scale(${mix(2.2, 1, q)}) rotate(${mix(-16, -4, q)}deg)`; }); }
  }

  if (s.show === "race") {
    const rows = s.rows.map((r) => ({ name: r.name, at: r.points.map((v) => (v / r.points[0]) * s.start) })), all = rows.flatMap((r) => r.at), lo = Math.min(...all), hi = Math.max(...all), ink = INK[s.look], [t0, t1] = ev.count;
    const X = (k, n) => 84 + (k / (n - 1)) * 600, Y = (v) => 1430 - ((v - lo) / (hi - lo)) * 690, foot = el("div", "title", pic, `<span>${esc(s.from)}</span><span style="position:absolute;left:480px">${esc(s.to)}</span>`); foot.style.top = "1490px";
    s.draw = (g, t) => {
      const q = soft((t - t0) / (t1 - t0));
      g.strokeStyle = ink.b; g.lineWidth = 4; g.setLineDash([12, 14]); g.beginPath(); g.moveTo(84, Y(s.start)); g.lineTo(1000, Y(s.start)); g.stroke(); g.setLineDash([]);
      for (const r of rows) {
        const n = r.at.length, f = q * (n - 1), k = Math.min(n - 1, Math.floor(f)), v = mix(r.at[k], r.at[Math.min(n - 1, k + 1)], f - k), x = X(f, n), y = Y(v), col = r.at.at(-1) >= s.start ? ink.up : ink.down;
        g.strokeStyle = col; g.lineWidth = 14; g.lineJoin = g.lineCap = "round"; g.beginPath(); for (let j = 0; j <= k; j++) g.lineTo(X(j, n), Y(r.at[j])); g.lineTo(x, y); g.stroke();
        const ring = (t * 1.1) % 1; g.globalAlpha = 1 - ring; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 24 + ring * 46, 0, 7); g.stroke(); g.globalAlpha = 1;
        g.fillStyle = col; g.beginPath(); g.arc(x, y, 24, 0, 7); g.fill();
        // The names keep clear of each other while the lines are still close.
        const other = rows.find((o) => o !== r), push = other ? Math.max(0, 1 - Math.abs(y - Y(mix(other.at[k], other.at[Math.min(n - 1, k + 1)], f - k))) / 150) * 75 * (r.at.at(-1) >= other.at.at(-1) ? -1 : 1) : 0;
        g.textAlign = "left"; g.textBaseline = "middle"; g.fillStyle = ink.fg; g.font = "700 50px Ext, Sans"; g.fillText(r.name, x + 44, y - 30 + push); g.fillStyle = col; g.font = "700 62px Ext, Sans"; g.fillText("\u20b9" + num(Math.round((q >= 1 ? r.at.at(-1) : v) / 100) * 100), x + 44, y + 28 + push);
      }
    };
  }

  if (s.show === "people") {
    const order = Array.from({ length: 100 }, (_, k) => k).sort((a, b) => noise(a + 0.7) - noise(b + 0.7)), when = new Map(order.slice(0, s.fall).map((k, n) => [k, n / s.fall])), [t0, t1] = ev.count, ink = INK[s.look];
    const l = el("div", "title", pic), v = el("span", "down", l), rest = el("span", "", l); l.style.cssText += "top:640px;font-size:64px;font-weight:700;color:var(--fg)"; rest.style.marginLeft = "44px";
    steps.push((t) => { const n = Math.round(s.fall * clamp((t - t0) / (t1 - t0))); v.textContent = `${n} ${s.fell}`; rest.textContent = `${100 - n} ${s.stood}`; });
    s.draw = (g, t) => {
      for (let k = 0; k < 100; k++) {
        const x = 118 + (k % 10) * 90, y = 812 + Math.floor(k / 10) * 80, f = when.get(k), q = f === undefined ? 0 : spring((t - t0 - f * (t1 - t0)) / 0.5), here = spring((t + (s.hook ? 0.6 : 0.1) - (k / 100) * 0.3) / 0.35), hop = q ? 0 : Math.abs(Math.sin((s.at + t) * 4 + k)) * 5;
        if (here <= 0) continue;
        g.save(); g.translate(x, y + 26 - hop); g.rotate(q * (k % 2 ? 1.5 : -1.5)); g.scale(here, here); g.fillStyle = q > 0.3 ? ink.down : ink.a; g.beginPath(); g.arc(0, -50, 14, 0, 7); g.fill(); g.beginPath(); g.roundRect(-19, -32, 38, 34, [17, 17, 5, 5]); g.fill(); g.restore();
      }
    };
  }

  // Money pours out from under the meter for as long as it is the picture.
  if (s.show === "meter") s.draw = (g, t) => { for (let k = 0; k < 26; k++) { const life = 1.5, q = ((t + 1.5 + noise(k) * life) % life) / life, x = 540 + (noise(k + 40) - 0.5) * 760; notes(g, x + Math.sin(t * 2 + k) * 24, 1060 + q * q * 980, 236, 84, (noise(k + 70) - 0.5) * 1.3 + Math.sin(t * 3 + k) * 0.35, k); } };

  if (s.show === "slip") {
    const box = el("div", "slip", pic, `<small>${esc(s.small)}</small><p>${esc(s.name)}</p><p><span class="word"><i></i><b>${esc(s.word)}</b></span>${esc(s.rest)}</p>`), ring = box.querySelector("i"), word = box.querySelector("b"), stamp = s.stamp ? el("div", "stamp", pic, esc(s.stamp)) : null;
    steps.push((t) => {
      const p = s.hook ? spring((t + 0.15) / 0.5) : spring(t / 0.5); box.style.transform = `translateY(${(1 - p) * 420}px) rotate(${(1 - p) * 6 - 1 + Math.sin(t * 1.3) * 0.7}deg)`;
      const r = spring((t - ev.ring) / 0.45); ring.style.opacity = t > ev.ring ? 1 : 0; ring.style.transform = `scale(${mix(1.9, 1, r) * (1 + 0.05 * pulse(s.at + t))})`;
      if (ev.turn !== undefined) { const q = clamp((t - ev.turn) / 0.3); word.textContent = q < 0.5 ? s.word : s.swap; word.style.transform = `scaleY(${Math.max(0.02, Math.abs(1 - 2 * q))})`; ring.style.borderColor = q < 0.5 ? "#c4262e" : "#087a48"; }
      if (stamp) { const q = spring((t - ev.land) / 0.4); stamp.style.opacity = t > ev.land ? 1 : 0; stamp.style.transform = `scale(${mix(2.2, 1, q)}) rotate(${mix(-16, -3, q)}deg)`; }
    });
  }

  if (s.show === "clue") {
    const art = el("div", "clue", pic, D.drawn[s.art]), tag = s.tag ? el("div", "num", pic, esc(s.tag)) : null;
    steps.push((t) => { const p = s.hook ? spring((t + 0.2) / 0.5) : spring((t - 0.05) / 0.5); art.style.transform = `translateY(${(1 - p) * 300}px) scale(${mix(0.3, 1, p) * (1 + 0.025 * pulse(s.at + t))}) rotate(${(1 - p) * -24 + Math.sin(t * 1.9) * 2.4}deg)`; if (tag) { const q = spring((t - 0.02) / 0.4); tag.style.transform = `scale(${mix(0.4, 1, q)}) rotate(-3deg)`; } });
  }

  if (s.show === "end") {
    head.querySelector(".brand").style.visibility = "hidden";
    const logo = el("div", "brand", pic, D.mark); logo.style.cssText = "position:absolute;left:72px;top:860px;font-size:100px;letter-spacing:-.03em"; logo.style.fontSize = `${Math.min(178, (100 * 936) / logo.offsetWidth)}px`;
    const d = logo.querySelector(".dot"), q = d.getBoundingClientRect(); s.home = { x: q.left + q.width / 2, y: q.top + q.height / 2, r: q.width / 2 };
    const pill = el("div", "pill", pic, esc(D.site + (s.path && s.path !== "/" && (D.site + s.path).length < 34 ? s.path : ""))); pill.style.top = "1130px"; if (pill.offsetWidth > 936) pill.style.fontSize = `${(56 * 936) / pill.offsetWidth}px`;
    const more = el("div", "title", pic, esc(D.says.follow)); more.style.cssText += "top:1290px;font-size:46px;color:var(--fg)";
    steps.push((t) => { more.style.opacity = clamp((t - ev.land - 0.5) / 0.3); });
    if (s.choices) {
      let x = 72; const tiles = s.choices.map((c) => { const e = el("div", "choice", pic, esc(c)); e.style.left = `${x}px`; x += e.offsetWidth + 34; return e; });
      steps.push((t) => tiles.forEach((e, k) => { const at = ev.land + 0.35 + k * 0.16, q = spring((t - at) / 0.4); e.style.opacity = t > at ? 1 : 0; e.style.transform = `scale(${mix(0.3, 1, q) * (1 + 0.05 * Math.max(0, Math.sin(t * 5 - k * 1.6)))}) rotate(${(k % 2 ? 1 : -1) * 2}deg)`; }));
    }
    steps.push((t) => { const p = spring((t - 0.1) / 0.5); logo.style.opacity = clamp(t / 0.12); logo.style.transform = `translateY(${(1 - p) * 90}px)`; const land = clamp((t - ev.land) / 0.05); if (!s.draw) s.draw = (g, at) => { g.fillStyle = INK[s.look].field; FIELD.forEach((f, k) => { const r = f.r * soft((at - 0.3 - noise(k) * 0.5) / 0.4) * (1 + 0.8 * pulse(s.at + at) * noise(k + 4)); if (r <= 0) return; g.beginPath(); g.arc(f.x, f.y + Math.sin((s.at + at) * 1.7 + f.x * 0.008 + f.y * 0.005) * 15, r, 0, 7); g.fill(); }); }; d.style.transform = `scale(${t < ev.land ? 0 : 1 + 0.55 * Math.exp(-(t - ev.land) * 7) * Math.cos((t - ev.land) * 14)})`; d.style.opacity = land; const w = spring((t - ev.land - 0.12) / 0.5); pill.style.opacity = t > ev.land + 0.12 ? 1 : 0; pill.style.transform = `scale(${mix(0.5, 1, w) * (1 + 0.02 * pulse(s.at + t))})`; });
  }

  // A band of another colour runs ahead of the new scene.
  const edge = i ? el("div", "edge", document.body) : null;
  if (edge) { edge.style.background = { ink: "#ffb224", paper: "#182642", sun: "#fff", blue: "#ffb224", mint: "#182642", red: "#ffb224" }[s.look]; document.body.insertBefore(edge, root); }
  made.push({ s, root, g: can.getContext("2d"), steps, edge, cut: s.reveal ? "circle" : ["up", "left", "right", "down"][i % 4] });
});

/** The site on a phone, with a camera that moves. */
function phoneScene(s, root, len, steps, page) {
  const take = page(s.take), next = s.then ? page(s.then.take) : null, ev = s.ev;
  const area = el("div", "area", root), cam = el("div", "cam", area), tilt = el("div", "tilt", cam), phone = el("div", "phone", tilt);
  el("div", "bar", phone, "9:41<i></i><em></em>");
  const sheet = (tk) => { const x = el("div", "screen", phone); x.style.height = `${tk.height}px`; el("img", "", x).src = tk.image; return x; };
  const one = sheet(take), two = next && sheet(next);
  const typed = (s.type || []).map((name, n) => { const k = take.typing[name]; if (!k) return null; return { at: ev.type[n], box: k.box, imgs: k.frames.map((f) => { const im = el("img", "", one); im.src = f; im.style.cssText = `left:${k.box.x}px;top:${k.box.y}px;width:${k.box.w}px;visibility:hidden`; return im; }) }; }).filter(Boolean);
  const target = s.tap && take.marks[s.tap.mark], wave = el("div", "wave", cam), finger = el("div", "finger", cam);
  const last = next || take, mark = s.ring && last.marks[s.ring], ring = mark && el("div", "ring", two || one);
  if (ring) ring.style.cssText = `left:${mark.x - 6}px;top:${mark.y - 6}px;width:${mark.w + 12}px;height:${mark.h + 12}px`;
  /** Where to look for a view: how far the page is scrolled, and what the camera centres on. */
  const look = (view, tk) => {
    const b = view?.mark ? tk.marks[view.mark] : null, zoom = view?.zoom ?? 1, y = b ? b.y + b.h / 2 : view?.y ?? 0;
    const scroll = clamp(b || view?.y ? y - 250 : 0, 0, Math.max(0, tk.height - 760));
    const cx = 92 + 20 + (b ? b.x + b.w / 2 : 206) * S, cy = b || view?.y ? TOP + (y - scroll) * S : 1080;
    // Close up, the phone fills the frame from edge to edge.
    const edge = zoom > 1.2 ? 530 / zoom : 0, inside = edge ? clamp(cx, 92 + edge, 988 - edge) : mix(540, cx, clamp((zoom - 1) / 0.35));
    return { scroll, zoom, cx: inside, cy: zoom > 1.001 ? cy : 1080 };
  };
  const views = [{ at: -1, v: look(s.from, take) }];
  // Follow the typing, field by field, unless the shot says where to look.
  if (!s.moves && typed.length > 1) typed.forEach((x) => { const b = x.box; take.marks[`#${b.y}`] = b; views.push({ at: x.at[0] - 0.25, v: look({ mark: `#${b.y}`, zoom: s.from?.zoom ?? 1.25 }, take) }); });
  (s.moves || []).forEach((m, k) => { const at = ev.moves[k]; views.push({ at, v: look(m.to, next && at > ev.tap ? next : take) }); });
  if (next) views.push({ at: ev.tap + 0.1, v: look(s.then.view, next), jump: true });
  views.sort((a, b) => a.at - b.at);
  const viewAt = (t) => {
    let v = views[0].v;
    for (let k = 1; k < views.length; k++) { const p = soft((t - views[k].at) / (views[k].jump ? 0.5 : 0.75)), b = views[k].v; v = { scroll: views[k].jump ? (p > 0 ? b.scroll : v.scroll) : mix(v.scroll, b.scroll, p), zoom: mix(v.zoom, b.zoom, p), cx: mix(v.cx, b.cx, p), cy: mix(v.cy, b.cy, p) }; }
    return v;
  };
  const before = made.at(-1)?.s, first = before?.show !== "phone";
  steps.push((t) => {
    const p = first ? spring(t / 0.62) : 1, v = viewAt(t), z = v.zoom * (1 + 0.03 * clamp(t / len));
    cam.style.transform = `translate(${540 - z * v.cx}px, ${(z > 1.02 ? 1130 : 1080) - z * v.cy}px) scale(${z})`;
    // It arrives leaning and then keeps swaying a little, more when seen whole.
    const free = clamp(1.6 - v.zoom * 0.9, 0.12, 1);
    tilt.style.transform = `perspective(2600px) translateY(${(1 - p) * 1300}px) rotateX(${(1 - p) * 34}deg) rotateY(${Math.sin((s.at + t) * 1.15) * 5 * free}deg) rotateZ(${(1 - p) * -14 + Math.sin((s.at + t) * 0.8) * 1.1 * free}deg)`;
    const slide = two ? soft((t - ev.tap - 0.12) / 0.32) : 0;
    one.style.transform = `translate(${-slide * 300}px, ${-(slide >= 1 ? 0 : v.scroll * (two && t > ev.tap + 0.1 ? 0 : 1)) * S}px) scale(${S})`;
    if (two) { two.style.transform = `translate(${(1 - slide) * 870}px, ${-(t > ev.tap + 0.1 ? v.scroll : 0) * S}px) scale(${S})`; two.style.visibility = slide > 0 ? "visible" : "hidden"; }
    typed.forEach((x) => { const k = t < x.at[0] ? -1 : Math.min(x.imgs.length - 1, Math.floor(clamp((t - x.at[0]) / (x.at[1] - x.at[0])) * (x.imgs.length - 1) + 0.001)); x.imgs.forEach((im, j) => { im.style.visibility = j === k ? "visible" : "hidden"; }); });
    if (target) {
      const x = 92 + 20 + (target.x + target.w / 2) * S, y = TOP + (target.y + target.h / 2 - (t > ev.tap + 0.1 ? viewAt(ev.tap).scroll : v.scroll)) * S, near = soft((t - ev.tap + 0.5) / 0.42), press = Math.exp(-(((t - ev.tap - 0.03) / 0.07) ** 2));
      finger.style.left = wave.style.left = `${mix(x + 420, x, near)}px`; finger.style.top = wave.style.top = `${mix(y + 620, y, near)}px`;
      finger.style.opacity = clamp((t - ev.tap + 0.5) / 0.1) * (1 - clamp((t - ev.tap - 0.25) / 0.2)); finger.style.transform = `scale(${1 - 0.28 * press})`;
      const w = clamp((t - ev.tap) / 0.45); wave.style.opacity = t > ev.tap ? 1 - w : 0; wave.style.transform = `scale(${1 + w * 2.4})`;
    }
    if (ring) { const q = spring((t - ev.ring) / 0.42); ring.style.opacity = t > ev.ring ? 1 : 0; ring.style.transform = `scale(${mix(1.35, 1, q)})`; }
  });
}

// --- dots and cuts ---
const places = made.map((m) => layoutOf(m.s).map(put));
const FLY = 0.62, APART = 0.34;
function dots(m, i, t) {
  const g = m.g, s = m.s, ink = INK[s.look], now = places[i], was = i ? places[i - 1] : FIELD.map((d, k) => ({ ...d, x: W / 2 + (noise(k) - 0.5) * W * 1.57, y: H / 2 + (noise(k + 50) - 0.5) * H * 1.35, r: 0 }));
  g.clearRect(0, 0, W, H);
  if (s.draw) { g.save(); if (WIDE && s.show !== "end") g.setTransform(PIC.k, 0, 0, PIC.k, PIC.x, PIC.y); s.draw(g, t); g.restore(); }
  const beat = pulse(s.at + t), clock = s.at + t;
  for (let k = 0; k < N; k++) {
    const a = i ? was[k] : { ...was[k], r: now[k].r }, b = now[k], late = (b.gather ? noise(k) : s.show === "line" || s.show === "dots" || s.show === "versus" || s.show === "coins" ? (k % 100) / 100 : noise(k)) * (b.gather ? 0.22 : APART), p = soft((t + (i ? 0.1 : 0.42) - late) / (b.gather ? 0.5 : FLY)), bend = Math.sin(Math.PI * p) * 0.16, dx = b.x - a.x, dy = b.y - a.y;
    let x = a.x + dx * p - dy * bend, y = a.y + dy * p + dx * bend, r = mix(a.r, b.r, p);
    if (b.turn) { const w = Math.sin(clock * 0.7 + k) * 16 * p; x += w; y += Math.cos(clock * 0.9 + k * 1.7) * 16 * p; }
    if (b.c === "field" && b.r < 10) { y += Math.sin(clock * 1.7 + x * 0.008 + y * 0.005) * 15 * p; r *= 1 + 0.7 * beat * (0.5 + 0.5 * Math.sin(clock * 2.2 + x * 0.011 - y * 0.007)); }
    else if (b.wavy) { y += Math.sin(clock * 3.1 + k * 0.09) * 46 * p; r *= 1 + 0.6 * beat; }
    else if (!b.gather) { x += Math.sin(clock * 1.7 + k * 2.4) * 1.6; y += Math.cos(clock * 1.3 + k * 1.9) * 1.6; r *= 1 + 0.05 * beat; }
    if (s.show === "line" && p >= 1) r *= 1 - clamp((t - 0.7) / 0.6);
    if (b.gather && p >= 0.985) continue;
    if (r < 0.3) continue;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = b.c === "coin" ? (s.look === "blue" ? "#ffb224" : "#2f62c4") : p < 0.5 && a.c !== b.c && a.c === "field" ? ink.b : ink[b.c]; g.fill();
    if (b.rupee && p > 0.7) { g.fillStyle = s.look === "blue" ? "#182642" : "#fff"; g.font = `700 ${r * 1.1}px Ext, Sans`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("\u20b9", x, y + r * 0.06); }
  }
}

// --- what runs over all the shots ---
const overs = [];
if (D.over?.meter) {
  const { perSecond, label } = D.over.meter, box = el("div", "meter", document.body, `<small>${esc(label)}</small><b></b><i></i>`), fig = box.querySelector("b"), lamp = box.querySelector("i"), turn = D.scenes[1]?.at ?? 1e9, last = D.scenes.at(-1).at;
  overs.push((t) => {
    fig.textContent = "\u20b9" + num(Math.floor(perSecond * t)); lamp.style.opacity = t % 1 < 0.55 ? 1 : 0.15;
    // Large while it is the picture, then small in the corner, where it keeps running.
    const p = soft((t - turn + 0.2) / 0.45), k = mix(1, 0.44, p); const e = soft((t - last + 0.15) / 0.5); box.style.transform = `translate(${mix(mix(0, 6, p), 0, e)}px, ${mix(mix(0, -612, p), 690, e)}px) scale(${mix(k, 0.86, e) * (1 + (1 - p) * 0.012 * Math.sin(t * 9))})`;
  });
}
if (D.over?.clock) {
  const end = D.scenes[D.over.clock.endsAt].at, all = D.over.clock.seconds, R = 70, round = 2 * Math.PI * R;
  const box = el("div", "clock", document.body, `<svg viewBox="0 0 168 168"><circle cx="84" cy="84" r="80" fill="#fff" stroke="#182642" stroke-width="8"/><circle cx="84" cy="84" r="${R - 6}" fill="none" stroke="#e08c00" stroke-width="14" stroke-dasharray="${round}" transform="rotate(-90 84 84)"/></svg><b></b>`), arc = box.querySelectorAll("circle")[1], fig = box.querySelector("b"), len = 2 * Math.PI * (R - 6);
  arc.setAttribute("stroke-dasharray", len);
  overs.push((t) => { const left = clamp(end - t, 0, all), n = Math.ceil(left), beat = left > 0 && left < all ? Math.exp(-((Math.ceil(left) - left)) * 7) : 0; fig.textContent = n; arc.setAttribute("stroke-dashoffset", len * (1 - left / all)); box.style.visibility = t >= end ? "hidden" : "visible"; box.style.transform = `scale(${1 + (left <= 3.05 ? 0.3 : 0.12) * beat})`; fig.style.color = left <= 3 ? "#c4262e" : "#182642"; });
}

const HALF = 0.15;
function clip(kind, p, from) {
  const q = `${(1 - p) * 100}%`;
  if (kind === "circle") return `circle(${p * 1160}px at ${from?.x ?? W / 2}px ${from?.y ?? (WIDE ? 540 : 1000)}px)`;
  return kind === "up" ? `inset(${q} 0 0 0)` : kind === "down" ? `inset(0 0 ${q} 0)` : kind === "left" ? `inset(0 0 0 ${q})` : `inset(0 ${q} 0 0)`;
}
window.seek = (time) => {
  made.forEach((m, i) => {
    const { s, root, edge, cut } = m, next = made[i + 1], enter = i ? (time - s.at + HALF) / (HALF * 2) : 1, on = enter > 0 && time < (next ? next.s.at + HALF + 0.05 : 1e9);
    root.style.display = on ? "block" : "none";
    if (edge) { edge.style.display = on && enter < 1 ? "block" : "none"; edge.style.clipPath = clip(cut, out(enter * 1.25)); }
    if (!on) return;
    const t = Math.max(0, time - s.at), p = soft(enter);
    root.style.clipPath = enter < 1 ? clip(cut, p) : "none";
    // The scene that leaves is pushed the way the new one moves.
    const gone = next ? soft((time - next.s.at + HALF) / (HALF * 2)) : 0, push = gone * 220;
    root.style.transform = gone > 0 ? { up: `translateY(${-push}px)`, down: `translateY(${push}px)`, left: `translateX(${-push}px)`, right: `translateX(${push}px)`, circle: `scale(${1 + gone * 0.08})` }[next.cut] : "none";
    m.steps.forEach((f) => f(t));
    dots(m, i, time - s.at);
  });
  overs.forEach((f) => f(time));
};
window.ready = Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
