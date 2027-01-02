import type { NavGroup } from "@/components/nav-items";
import { JobDots } from "@/components/shell/JobDots";
import { cn } from "@/lib/utils";

/** One of the eight jobs as a small tile on the home page: the drawing and the word it has in Explore. */
export function JobTile({ job, className, ...rest }: { job: NavGroup } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest} style={{ ["--tint" as string]: `var(${job.tint})` }} className={cn("card-link flex min-h-[4.25rem] min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-card px-0.5 py-2", className)}>
      <JobDots job={job.id} className="h-8 w-[3.125rem]" />
      <span className="max-w-full truncate text-sm font-medium leading-tight tracking-tight">{job.name}</span>
    </button>
  );
}
