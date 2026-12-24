"use client";

import { Roll } from "@/components/anim/Roll";

/** A figure from a page that fetches its own prices. It turns over the same way as every other live figure. */
export function FlashNumber({ value, format = String, className, flashOn = "value" }: { value: number; format?: (n: number) => string; className?: string; /** "sign" leaves out the colour, for figures that already have one. */ flashOn?: "value" | "sign" }) {
  return <Roll value={value} text={format(value)} tint={flashOn === "value"} className={className} />;
}
