import type { NavGroup } from "@/components/nav-items";
import { cn } from "@/lib/utils";

/** One of the eight jobs as a tile: the same drawing and word on the home page and in Explore. */
export function JobTile({ job, on, className, ...rest }: { job: NavGroup; on?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest} style={{ ["--tint" as string]: `var(${job.tint})` }} className={cn("card-link flex min-h-[4.25rem] min-w-0 flex-col items-center justify-center gap-1 rounded-xl border px-1 py-1.5", on ? "border-mark bg-card" : "border-transparent", className)}>
      <span aria-hidden className="icon-tile !h-9 !w-9 !rounded-[10px]"><job.icon className="h-[18px] w-[18px]" /></span>
      <span className={cn("max-w-full truncate text-sm leading-tight", on ? "font-semibold" : "font-medium t-mid")}>{job.name}</span>
    </button>
  );
}
