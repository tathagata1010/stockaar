import type { Rgb } from "@/components/anim/canvas";
import type { Ink, Look } from "@/lib/dots";

/** A dot of the number. `phase` is where it is on its way from one year to the next. */
type Dot = { x: number; y: number; vx: number; vy: number; r: number; c: Rgb; home: Look; ink: Rgb; phase: "wait" | "home" | "fall" | "rise" | "burst"; at: number; /** Its rocket, and its place in it. */ g: number; k: number; fx: number; fy: number };
type Spark = { x: number; y: number; vx: number; vy: number; r: number; c: Rgb; born: number; life: number };
type Rocket = { x: number; y: number; from: number; born: number; c: Rgb; big: number };

/** What fireworks are coloured with: the marigold of "here", and the four colours that stand for things, never green or red for a price. */
const PARTY: Ink[] = ["mark", "d1", "d2", "d3", "d4"];
/** Where the five rockets of a turning year go off, across and down. */
const SKY = [[0.5, 0.26], [0.2, 0.34], [0.8, 0.3], [0.34, 0.52], [0.68, 0.5]];
const FALL = 520, RISE = 620, APART = 230, HANG = 780, TURN = 2.399963;
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/**
 * Fireworks, and a number made of dots that can turn into them and back. Drawn on one canvas and
 * only while something moves. DotStage flies dots from picture to picture; here they also have
 * weight, which is what makes a firework one.
 */
export class Show {
  private dots: Dot[] = []; private sparks: Spark[] = []; private rockets: Rocket[] = [];
  private raf = 0; private last = 0; private w = 0; private h = 0; private life = 0;
  /** Lets the dots hover a little, like bees. */
  alive = false;
  constructor(private canvas: HTMLCanvasElement, private ink: Record<Ink, Rgb>, /** Nothing flies for people who ask for less motion. */ private calm: boolean) {}

  /** A new size or theme: everything goes straight to its place. */
  fit(w: number, h: number, ink: Record<Ink, Rgb>, looks: Look[]) { this.w = w; this.h = h; this.ink = ink; this.sparks = []; this.rockets = []; this.put(looks); }
  put(looks: Look[]) { this.dots = looks.map((l) => ({ ...this.fresh(l), x: l.x, y: l.y, r: l.r, phase: "home" as const })); this.wake(); }
  private fresh = (l: Look): Dot => ({ x: l.x, y: l.y, vx: 0, vy: 0, r: 0, c: [...this.ink[l.c]] as Rgb, home: l, ink: this.ink[l.c], phase: "wait", at: 0, g: 0, k: 0, fx: 0, fy: 0 });

  /** Written dot by dot, in order. Returns how long it takes. */
  write(looks: Look[], ms: number): number {
    if (this.calm) { this.put(looks); return 0; }
    const now = performance.now();
    this.dots = looks.map((l, i) => ({ ...this.fresh(l), y: l.y - 14, at: now + (i / looks.length) * ms }));
    this.wake();
    return ms + 400;
  }

  /** The number falls down, goes up as five rockets, bursts, and lands as the next one. */
  turn(looks: Look[]): number {
    if (this.calm) { this.put(looks); return 0; }
    const now = performance.now(), n = looks.length, had = this.dots;
    this.dots = looks.map((l, i) => {
      const was = had[Math.floor((i / n) * had.length)] as Dot | undefined, g = i % SKY.length, d = this.fresh(l);
      if (was) { d.x = was.x; d.y = was.y; d.r = was.r; d.c = [...was.c] as Rgb; }
      return { ...d, phase: "fall" as const, at: now + (was ? ((i * 0.618034) % 1) * 160 : -FALL), g, k: Math.floor(i / SKY.length), fx: d.x, fy: d.y };
    });
    this.wake();
    return FALL + RISE + APART * SKY.length + HANG + 900;
  }

  /** One rocket from below, going off at that point. Straight away when `now`. */
  fire(x: number, y: number, big = 1, now = false) {
    if (this.calm || this.rockets.length + this.sparks.length / 58 > 7) return;
    const c = this.ink[PARTY[Math.floor(Math.random() * PARTY.length)]];
    if (now) this.burst(x, y, c, big); else this.rockets.push({ x, y, from: this.h + 6, born: performance.now(), c, big });
    this.wake();
  }
  /** A rocket to anywhere in the upper part of the sky. */
  fireSomewhere(high: number) { this.fire(this.w * (0.08 + Math.random() * 0.84), this.h * high * (0.25 + Math.random() * 0.75), 0.55 + Math.random() * 0.4); }
  private burst(x: number, y: number, c: Rgb, big: number) {
    const now = performance.now(), R = Math.min(this.w * 0.27, 118) * big, other = this.ink[PARTY[Math.floor(Math.random() * PARTY.length)]];
    [[1, 26], [0.68, 18], [0.36, 10], [0.12, 4]].forEach(([f, n], ring) => { const off = Math.random() * 6; for (let i = 0; i < n; i++) { const a = off + (i / n) * Math.PI * 2, v = R * f * 2.7 * (0.94 + Math.random() * 0.12); this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: (ring === 0 ? 2.8 : 3.3) * Math.max(0.8, big), c: ring === 1 || ring === 3 ? other : c, born: now, life: 1150 + Math.random() * 350 }); } });
  }
  /** Pushes the dots of the number aside. They come back by themselves. */
  push(x: number, y: number) {
    if (this.calm) return;
    const R = Math.min(110, this.w * 0.24);
    for (const d of this.dots) { const dx = d.x - x, dy = d.y - y, near = Math.hypot(dx, dy) || 1; if (d.phase === "home" && near < R) { const v = (1 - near / R) * 620; d.vx += (dx / near) * v; d.vy += (dy / near) * v; } }
    this.wake();
  }
  /** The dot under a finger. */
  pick(x: number, y: number, slack: number): number | null {
    let best: number | null = null, near = slack;
    this.dots.forEach((d, i) => { const f = Math.hypot(d.x - x, d.y - y) - d.r; if (f < near) { near = f; best = i; } });
    return best;
  }
  wake() { if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.step); } }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }

  private step = (t: number) => {
    this.raf = 0;
    const g = this.canvas.getContext("2d"), { w, h } = this;
    if (!g || !w) return;
    const dt = Math.min(0.034, Math.max(0.001, (t - this.last) / 1000)), dpr = this.canvas.width / w || 1, drag = Math.exp(-2.7 * dt);
    this.last = t;
    let moving = false;
    this.life += ((this.alive && !this.calm ? 1 : 0) - this.life) * Math.min(1, dt * 3);
    if (this.life < 0.02 && !this.alive) this.life = 0; else moving = true;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const spot = (x: number, y: number, r: number, c: Rgb, a = 1) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`; g.fill(); };

    this.dots.forEach((d, i) => {
      const since = t - d.at;
      if (d.phase === "wait") { moving = true; if (since < 0) return; d.phase = "home"; }
      const [sx, sy] = SKY[d.g], ax = sx * w, ay = sy * h, lx = w / 2 + (ax - w / 2) * 0.55;
      if (d.phase === "fall") {
        const p = Math.max(0, Math.min(1, since / FALL)), e = p * p;
        d.x = d.fx + (lx - d.fx) * p; d.y = d.fy + (h + 10 - d.fy) * e;
        if (p >= 1) { d.phase = "rise"; d.at = t + Math.max(0, FALL + d.g * APART + d.k * 4 - since); d.ink = this.ink[PARTY[d.g]]; if (!d.r) d.r = d.home.r; }
      } else if (d.phase === "rise") {
        const p = Math.max(0, Math.min(1, since / RISE)), e = 1 - (1 - p) ** 2.4;
        d.x = lx + (ax - lx) * e + Math.sin(p * 9 + d.k) * 1.5 * (1 - p); d.y = h + 10 + (ay - h - 10) * e; d.c = mix(d.c, d.ink, 0.2);
        // The rocket goes off when its last dot has caught up.
        if (since >= RISE + (this.dots.length / SKY.length - d.k) * 4) {
          const a = d.k * TURN, R = Math.min(w * 0.3, h * 0.46, 170), v = R * 2.7 * (d.k % 3 === 0 ? 0.5 : 1) * (0.9 + ((d.k * 0.618) % 1) * 0.16);
          Object.assign(d, { phase: "burst", at: t, vx: Math.cos(a) * v, vy: Math.sin(a) * v });
        }
      } else if (d.phase === "burst") {
        d.vx *= drag; d.vy = d.vy * drag + 120 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
        if (since > HANG + (i / this.dots.length) * 420) { d.phase = "home"; d.ink = this.ink[d.home.c]; }
      }
      if (d.phase === "home") {
        d.vx += ((d.home.x - d.x) * 90 - d.vx * 13) * dt; d.vy += ((d.home.y - d.y) * 90 - d.vy * 13) * dt; d.x += d.vx * dt; d.y += d.vy * dt;
        d.c = mix(d.c, d.ink, Math.min(1, dt * 6)); d.r += (d.home.r - d.r) * Math.min(1, dt * 9);
        if (Math.abs(d.home.x - d.x) + Math.abs(d.home.y - d.y) < 0.15 && Math.abs(d.vx) + Math.abs(d.vy) < 2 && Math.abs(d.home.r - d.r) < 0.05) { d.x = d.home.x; d.y = d.home.y; d.r = d.home.r; d.vx = d.vy = 0; d.c = [...d.ink] as Rgb; } else moving = true;
      } else moving = true;
      const sway = d.phase === "home" ? this.life * Math.min(1.1, d.r * 0.24) : 0;
      spot(d.x + Math.sin(t / 590 + i * 2.4) * sway, d.y + Math.cos(t / 770 + i * 1.9) * sway, d.r, d.c, d.home.a ?? 1);
    });

    this.rockets = this.rockets.filter((k) => {
      const p = (t - k.born) / RISE;
      if (p >= 1) { this.burst(k.x, k.y, k.c, k.big); return false; }
      for (let j = 0; j < 4; j++) { const q = Math.max(0, p - j * 0.045), e = 1 - (1 - q) ** 2.4; spot(k.x + Math.sin(q * 9) * 1.5 * (1 - q), k.from + (k.y - k.from) * e, 2.4 - j * 0.45, k.c, 1 - j * 0.22); }
      return true;
    });
    this.sparks = this.sparks.filter((s) => {
      const p = (t - s.born) / s.life;
      if (p >= 1) return false;
      s.vx *= drag; s.vy = s.vy * drag + 70 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      const a = p < 0.55 ? 1 : 1 - (p - 0.55) / 0.45;
      spot(s.x - s.vx * 0.05, s.y - s.vy * 0.05, s.r * 0.5, s.c, a * 0.45); spot(s.x, s.y, s.r * (1 - p * 0.35), s.c, a);
      return true;
    });
    if (moving || this.sparks.length || this.rockets.length) this.raf = requestAnimationFrame(this.step);
  };
}
