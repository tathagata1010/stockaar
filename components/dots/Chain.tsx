import Link from "next/link";
import { TINT } from "@/components/dots/Stage";
import { StockLogo } from "@/components/StockLogo";
import { because, plain, type Step, type Web } from "@/lib/links";

/** A way from one company to another, read from the top: each company, and what ties it to the next. */
export function Chain({ web, from, steps }: { web: Web; from: number; steps: Step[] }) {
  const stops = [from, ...steps.map((s) => s.to)];
  return (
    <ol key={stops.join("-")}>
      {stops.map((c, i) => {
        const s = steps[i], tint = s && `rgb(var(${TINT[web.h[s.via].k]}))`, at = i * 420;
        return (
          <li key={i} className="flex gap-3">
            <div className="flex w-10 shrink-0 flex-col items-center">
              <span className="chain-stop" style={{ animationDelay: `${at}ms` }}><StockLogo symbol={web.s[c]} className={i === 0 || i === stops.length - 1 ? "outline outline-2 outline-offset-2 outline-mark" : ""} /></span>
              {s && <span aria-hidden className="flex flex-1 flex-col items-center justify-evenly py-1.5">{Array.from({ length: 3 }, (_, k) => <span key={k} className="chain-stop h-[5px] w-[5px] rounded-full" style={{ background: tint, animationDelay: `${at + 160 + k * 90}ms` }} />)}</span>}
            </div>
            <div className="min-w-0 flex-1 pb-3">
              <Link href={`/stock/${encodeURIComponent(web.s[c])}`} prefetch={false} className="arrive flex min-h-10 items-center font-semibold leading-tight underline-offset-4 hover:underline" style={{ animationDelay: `${at + 60}ms` }}>{plain(web.n[c])}</Link>
              {s && <p className="arrive mt-1.5 pb-1 text-sm leading-snug t-mid" style={{ animationDelay: `${at + 280}ms` }}>{because(web, s.via, c, s.to)}.</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
