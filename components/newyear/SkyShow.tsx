"use client";

import { useRef } from "react";
import { useRockets, useShow } from "@/components/newyear/useShow";

/** Fireworks over the market's sky on the nights around New Year, in the same gusts as everything else there. */
export default function SkyShow({ on, gust }: { on: boolean; gust: number }) {
  const canvas = useRef<HTMLCanvasElement>(null), { show } = useShow(canvas, () => []);
  useRockets(show, on, gust, 0.55);
  return <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 z-[1] h-full w-full" />;
}
