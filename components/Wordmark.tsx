import { cn } from "@/lib/utils";

/** "stocकaar": ink letters with the Devanagari क in marigold. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span aria-label="Stockaar" className={cn("whitespace-nowrap text-xl font-semibold leading-none tracking-tight", className)}>
      <span aria-hidden>
        stoc<span className="text-mark" style={{ fontFamily: "var(--font-deva)" }}>क</span>aar
      </span>
    </span>
  );
}
