"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { Sector } from "@/lib/nse-symbols";
import logos from "@/lib/logo-index.json";

const FULL = new Set(logos.full.split(" "));
const SMALL = new Set(logos.small.split(" "));

function getInitials(symbol: string): string {
  const clean = symbol.replace(/[^A-Z0-9]/gi, "").toUpperCase();
  return clean.slice(0, 2);
}

const SIZE_PX: Record<string, number> = {
  xs: 24, sm: 32, md: 40, lg: 56, xl: 80,
};

export function StockLogo({
  symbol,
  name,
  size = "md",
  className,
}: {
  symbol: string;
  name?: string;
  sector?: Sector;
  domain?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
  animated?: boolean;
}) {
  const key = symbol.toUpperCase();
  const small = SMALL.has(key);
  const known = small || FULL.has(key);
  const [errored, setErrored] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const initials = getInitials(symbol);
  const px = SIZE_PX[size];

  const sizes = {
    xs: "h-6 w-6 text-mini",
    sm: "h-8 w-8 text-xs",
    md: "h-10 w-10 text-sm",
    lg: "h-14 w-14 text-lg",
    xl: "h-20 w-20 text-2xl",
  };

  const wrap = cn(
    "relative flex shrink-0 select-none items-center justify-center overflow-hidden rounded-md border border-border bg-white font-semibold text-text-mid",
    sizes[size],
    className,
  );

  return (
    <span role="img" data-logo aria-label={`${symbol} logo`} className={cn(wrap, "!bg-bg-2")}>
      <span aria-hidden className="leading-none">{initials}</span>
      {known && !errored && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/logo/${encodeURIComponent(key)}`}
          alt=""
          width={small ? 16 : px}
          height={small ? 16 : px}
          loading="lazy"
          // A 16px icon stays at its own size in the middle of the tile; stretching it would blur it.
          className={cn("absolute inset-0 h-full w-full bg-white", small ? "object-none" : "object-contain p-0.5", !loaded && "opacity-0")}
          ref={(img) => { if (img?.complete && img.naturalWidth) setLoaded(true); }}
          onLoad={() => setLoaded(true)}
          onError={() => setErrored(true)}
        />
      )}
    </span>
  );
}
