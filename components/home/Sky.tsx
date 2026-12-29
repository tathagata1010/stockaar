import type { ReactNode } from "react";
import { SkyScene } from "@/components/home/SkyScene";
import { getSky } from "@/lib/sky-data";

/** The market's day as a living picture, at the top of the home page and the dashboard. */
export async function Sky({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return <SkyScene data={await getSky()} note={note}>{children}</SkyScene>;
}

/** Holds the same room, with its words, while the picture is on its way. */
export const SkyWaiting = ({ children }: { children: ReactNode }) => (
  <div className="sky"><div className="sky-view"><div className="sky-words"><div className="sky-hi">{children}</div></div><div className="sky-land" /></div><div className="sky-foot" /></div>
);
