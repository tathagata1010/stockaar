import { Ellipsis, ExternalLink, Share, SquarePlus } from "lucide-react";
import { cornerOf, type Bar, type Phone } from "@/lib/install";
import { cn } from "@/lib/utils";

// eslint-disable-next-line @next/next/no-img-element
const Icon = ({ className }: { className: string }) => <img src="/icon-192.png" alt="" width={56} height={56} className={className} />;
const Line = ({ w }: { w: string }) => <span className="block h-1.5 rounded-full bg-bg-2" style={{ width: w }} />;
/** Where the finger goes. */
const Tap = ({ className }: { className?: string }) => <span className={cn("tap-here absolute h-7 w-7 rounded-full", className)} />;

/** The foot of somebody's own phone, doing the step that is being read: the button, the list, and the icon landing at home. */
export function InstallFilm({ at, phone, bar }: { at: number; phone: Phone; bar: Bar }) {
  const ios = phone.os === "ios", corner = ios ? cornerOf(bar) : "top", dots = !ios || bar === "safari26" || !!phone.inside, Sign = dots ? Ellipsis : Share;
  const button = <span className="relative grid h-7 w-7 place-items-center text-fg"><Sign className="h-4 w-4" />{at === 0 && <Tap />}</span>;
  const address = <span className="flex h-7 flex-1 items-center justify-center rounded-full bg-bg-2 text-[10px] t-muted">bazaardots.app</span>;
  const out = ios && !!phone.inside, Mark = out ? ExternalLink : SquarePlus;
  const onTop = corner === "top" || !!phone.inside || corner === null;
  return (
    <div aria-hidden className="relative mx-auto h-44 w-full max-w-[270px] overflow-hidden rounded-[26px] border-[3px] border-border-strong bg-bg">
      {/* 1. The page, with the browser's bar where this phone has it. */}
      <div className={cn("absolute inset-0 flex flex-col transition-opacity duration-300", at === 2 && "opacity-0")}>
        {onTop && <div className="flex items-center gap-2 border-b border-border bg-card px-2.5 py-1.5">{address}{button}</div>}
        <div className="flex-1 space-y-2.5 p-3.5"><span className="flex items-center gap-2"><Icon className="h-5 w-5 rounded-md" /><Line w="38%" /></span><Line w="86%" /><Line w="64%" /><Line w="74%" /></div>
        {!onTop && (corner === "middle"
          ? <div className="flex items-center justify-around border-t border-border bg-card px-2 py-2 text-muted"><Line w="14px" /><Line w="14px" />{button}<Line w="14px" /><Line w="14px" /></div>
          : <div className="m-2 flex items-center gap-2"><span className="h-7 w-7 rounded-full bg-bg-2" />{address}<span className="rounded-full bg-card shadow-pop">{button}</span></div>)}
      </div>
      {/* 2. The list that comes up. */}
      <div className={cn("absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-border bg-card px-3 pb-3 pt-2.5 shadow-pop transition-transform duration-500 ease-out", at === 1 ? "translate-y-0" : "translate-y-full")}>
        <span className="mx-auto mb-2 block h-1 w-8 rounded-full bg-border-strong" />
        <span className="flex h-8 items-center px-2"><Line w="46%" /></span>
        <span className="relative flex h-9 items-center justify-between rounded-lg bg-bg-2 px-2 text-xs font-medium">{out ? "Open in external browser" : ios ? "Add to Home Screen" : "Install app"}<Mark className="h-4 w-4" />{at === 1 && <Tap className="right-0.5" />}</span>
        <span className="flex h-8 items-center px-2"><Line w="58%" /></span>
      </div>
      {/* 3. Home, with the icon landing among the others. */}
      <div className={cn("absolute inset-0 grid grid-cols-4 content-center gap-x-4 gap-y-3 px-5 transition-opacity duration-300", at === 2 ? "opacity-100" : "opacity-0")}>
        {Array.from({ length: 8 }, (_, i) => <span key={i} className="flex flex-col items-center gap-1">{i === 5 ? <><span className="h-11 w-11 rounded-xl border border-dashed border-border-strong">{at === 2 && <Icon className="drop-in -m-px h-11 w-11 max-w-none rounded-xl" />}</span><span className="text-[8px] leading-none">Bazaardots</span></> : <><span className="h-11 w-11 rounded-xl bg-bg-2" /><span className="h-1 w-7 rounded-full bg-bg-2" /></>}</span>)}
      </div>
    </div>
  );
}
