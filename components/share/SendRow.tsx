"use client";

import { usePathname } from "next/navigation";
import { Send } from "./Send";

/** Pages about one person, which make no sense to anyone else. */
const OWN = /^\/(watchlist|alerts|account|research|read|admin|auth)(\/|$)/;

/** The end of a page is where somebody knows whether it was worth reading, and who else would think so. */
export function SendRow({ title }: { title: string }) {
  const path = usePathname();
  if (OWN.test(path)) return null;
  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-hairline pt-4">
      <p className="text-sm t-mid">Know someone who would like this?</p>
      <Send title={title} />
    </div>
  );
}
