import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Deeper answers on a long page, a line each. */
export const Folds = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn("card divide-y divide-hairline overflow-hidden empty:hidden", className)}>{children}</div>;

/**
 * One of them, opened where it stands. `says` tells what is inside, with a figure where there is
 * one, so that nobody has to open it to find out. It works without scripts, and a browser's own
 * search and links to a part of the page open it too.
 */
export function Fold({ title, says, children }: { title: ReactNode; says: ReactNode; children: ReactNode }) {
  return (
    <details suppressHydrationWarning className="fold group/fold">
      <summary className="flex min-h-[3.75rem] cursor-pointer list-none items-center gap-3 px-4 py-3 active:bg-bg-2 sm:px-5 [&::-webkit-details-marker]:hidden [@media(hover:hover)]:hover:bg-bg-2">
        <span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{title}</span><span className="mt-0.5 block text-sm leading-snug t-mid">{says}</span></span>
        <ChevronDown aria-hidden className="h-5 w-5 shrink-0 t-muted transition-transform duration-200 group-open/fold:rotate-180" />
      </summary>
      <div className="fold-body space-y-6 px-4 pb-5 pt-1 sm:px-5">{children}</div>
    </details>
  );
}
