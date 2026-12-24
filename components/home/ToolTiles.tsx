import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MoodGauge } from "@/components/market/MoodGauge";
import { quadrantOf } from "@/lib/index-days";
import { getIndexFile } from "@/lib/market-days";
import { moodView, rotationView } from "@/lib/market-view";
import { PRESETS } from "@/lib/shapes";
import { cn } from "@/lib/utils";

/** The tools people come back for, each showing today's own reading instead of a stock picture. */
export async function ToolTiles() {
  const file = await getIndexFile();
  const mood = moodView(file), spots = rotationView(file).spots.Sectors;
  const lead = spots.filter((s) => s.at === "leading").slice(0, 2).map((s) => s.name.replace(/^Nifty (India )?/, ""));
  return (
    <ul className="swipe grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Tile href="/shapes" title="Draw a chart, find the stocks" text="Sketch a line and see who moved like it, and what came next." go="Start drawing">
        <div className="flex h-full items-center justify-center rounded-md bg-bg-2 px-4">
          <svg viewBox="0 0 100 50" className="h-24"><path d={PRESETS[1].line.map((v, i) => `${i ? "L" : "M"}${(5 + (i / (PRESETS[1].line.length - 1)) * 90).toFixed(1)} ${(45 - v * 40).toFixed(1)}`).join("")} fill="none" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" className="line-in stroke-mark" /></svg>
        </div>
      </Tile>
      <Tile href="/mood" title="Market mood" text="Fear or greed, from five measures you can check." go="See what makes it up">
        {mood.now && <MoodGauge score={mood.now.score} was={mood.monthAgo} className="mx-auto max-w-[190px]" />}
      </Tile>
      <Tile href="/rotation" title="Sector rotation" text={lead.length ? `${lead.join(" and ")} ${lead.length > 1 ? "are" : "is"} leading now.` : "Who leads the market and who is fading."} go="Open the map">
        <MiniMap spots={spots.map(({ slug, x, y }) => ({ slug, x, y }))} />
      </Tile>
      <Tile href="/concalls" title="Earnings calls, read for you" text="Short lines, each open to the exact words management said." go="Read the calls">
        <div className="flex h-full flex-col justify-center gap-2 text-sm">
          <p className="self-start rounded-md rounded-bl-none bg-bg-2 px-3 py-2 t-mid">What did they promise?</p>
          <p className="self-end rounded-md rounded-br-none bg-brand px-3 py-2 text-brand-fg">And did they keep it?</p>
        </div>
      </Tile>
    </ul>
  );
}

function Tile({ href, title, text, go, className, children }: { href: string; title: string; text: string; go: string; className?: string; children: React.ReactNode }) {
  return (
    <li className={className}>
      <Link href={href} className="card group flex h-full flex-col p-4">
        <div aria-hidden className="h-32">{children}</div>
        <h3 className="mt-4 t-h3">{title}</h3>
        <p className="mt-1 text-sm leading-snug t-mid">{text}</p>
        <span className="mt-auto inline-flex items-center gap-1 pt-3 text-sm font-medium">{go}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></span>
      </Link>
    </li>
  );
}

function MiniMap({ spots }: { spots: { slug: string; x: number; y: number }[] }) {
  const mx = Math.max(1, ...spots.map((s) => Math.abs(s.x))), my = Math.max(1, ...spots.map((s) => Math.abs(s.y)));
  return (
    <svg viewBox="0 0 200 128" className="mx-auto h-full">
      <rect x={0} y={0} width={99} height={63} rx={8} className="fill-accent/[0.05]" /><rect x={101} y={0} width={99} height={63} rx={8} className="fill-accent/[0.12]" />
      <rect x={0} y={65} width={99} height={63} rx={8} className="fill-danger/[0.12]" /><rect x={101} y={65} width={99} height={63} rx={8} className="fill-danger/[0.05]" />
      {spots.map((s, i) => { const q = quadrantOf(s.x, s.y); return <circle key={s.slug} cx={100 + (s.x / mx) * 88} cy={64 - (s.y / my) * 54} r={4.5} strokeWidth={2} style={{ animationDelay: `${i * 40}ms` }} className={cn("dot-in", q === "leading" ? "fill-accent stroke-card" : q === "lagging" ? "fill-danger stroke-card" : q === "improving" ? "fill-card stroke-accent" : "fill-card stroke-danger")} />; })}
    </svg>
  );
}
