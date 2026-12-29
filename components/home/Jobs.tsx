"use client";

import { MENU } from "@/components/nav-items";
import { JobTile } from "@/components/shell/JobTile";
import { openExplore } from "@/components/shell/open-sheet";
import { cn } from "@/lib/utils";

/** Phones: the eight things people come to do, each opening Explore on its own tools. Computers have them in the menu. */
export function Jobs({ className }: { className?: string }) {
  return (
    <section aria-label="What do you want to do?" className={cn("lg:hidden", className)}>
      <div className="grid grid-cols-4 gap-2">{MENU.map((g) => <JobTile key={g.id} job={g} onClick={() => openExplore(g.id)} aria-haspopup="dialog" className="!border-border bg-card" />)}</div>
    </section>
  );
}
