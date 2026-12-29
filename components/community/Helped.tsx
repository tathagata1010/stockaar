"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { count } from "@/components/share/count";
import { Send } from "@/components/share/Send";
import { sortOf } from "@/lib/ideas";
import { goodMoment } from "@/lib/install";
import { Tell } from "./Tell";

/** The last line of a page. A yes leads to whoever else it would help; a no asks what was missing, once, in one box. */
export function Helped({ title }: { title: string }) {
  const path = usePathname();
  return <Ask key={path} title={title} sort={sortOf(path)} />;
}

function Ask({ title, sort }: { title: string; sort: string }) {
  const [said, setSaid] = useState<"yes" | "no" | null>(null);
  const say = (s: "yes" | "no") => { setSaid(s); count(s === "yes" ? "helped" : "missing", { page: sort }); if (s === "yes") goodMoment(); };
  return (
    <div className="mt-8 border-t border-hairline pt-4">
      <div className="flex flex-wrap items-center gap-2">
        {said === null ? (
          <div role="group" aria-label="Did this page help?" className="contents">
            <p className="mr-1 text-sm t-mid max-sm:w-full">Did this page help?</p>
            <button type="button" onClick={() => say("yes")} className="btn-ghost !min-h-10">Yes</button>
            <button type="button" onClick={() => say("no")} className="btn-ghost !min-h-10">Not quite</button>
          </div>
        ) : <p role="status" className="tile-in min-w-0 text-sm t-mid">{said === "yes" ? "Good to know. Who else would it help?" : "Thanks for saying so."}</p>}
        <span className="ml-auto"><Send title={title} className={said === "yes" ? "btn-brand !min-h-10" : "btn-ghost !min-h-10"} /></span>
      </div>
      {said === "no" && <Tell autoFocus className="tile-in mt-4 max-w-xl" label="What were you looking for?" hint="One line is enough." />}
    </div>
  );
}
