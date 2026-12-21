import { cn } from "@/lib/utils";

export function Disclaimer({ variant = "default", className }: { variant?: "default" | "bold"; className?: string }) {
  if (variant === "bold") {
    return (
      <div className={cn("border-t border-border pt-4 text-sm leading-relaxed t-mid", className)}>
        <p className="max-w-3xl">
          <strong className="font-semibold text-fg">For informational purposes only. Not investment advice.</strong>{" "}
          Scores, checks and summaries on this page come from automated rules applied to public market data.
          They are not recommendations to buy, sell or hold any security. Past performance does not
          guarantee future results. Consult a SEBI-registered investment adviser before acting.
        </p>
      </div>
    );
  }
  return (
    <p className={cn("text-xs text-muted", className)}>
      For informational purposes only. Not investment advice.
      Market data may be delayed up to 15 minutes when sourced from Yahoo Finance.
    </p>
  );
}
