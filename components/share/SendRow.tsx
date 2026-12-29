"use client";

import { usePathname } from "next/navigation";
import { Helped } from "@/components/community/Helped";

/** Pages about one person, which make no sense to anyone else. */
const OWN = /^\/(watchlist|saved|alerts|account|research|read|admin|auth)(\/|$)/;

/** The end of a page is where somebody knows whether it was worth reading, and who else would think so. */
export function SendRow({ title }: { title: string }) {
  const path = usePathname();
  if (OWN.test(path)) return null;
  return <Helped title={title} />;
}
