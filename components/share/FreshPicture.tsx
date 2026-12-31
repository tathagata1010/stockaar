"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** A picture that is drawn on the server when it is asked for: its place is held, and it comes in once it is whole. */
export function FreshPicture({ src, alt, eager = false }: { src: string; alt: string; eager?: boolean }) {
  const img = useRef<HTMLImageElement>(null), [here, setHere] = useState(false);
  // It may have arrived before this code did.
  useEffect(() => { if (img.current?.complete) setHere(true); }, []);
  return (
    <span className={cn("block aspect-[1200/630] border-b border-hairline", !here && "shimmer")}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={img} src={src} alt={alt} width={1200} height={630} loading={eager ? "eager" : "lazy"} onLoad={() => setHere(true)} onError={() => setHere(true)} className={cn("h-full w-full transition-opacity duration-500 motion-reduce:transition-none", here ? "opacity-100" : "opacity-0")} />
    </span>
  );
}
