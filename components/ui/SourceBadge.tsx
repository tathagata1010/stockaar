import { cn } from "@/lib/utils";

export type Source =
  | "bse"
  | "nse"
  | "yahoo"
  | "google"
  | "bing"
  | "moneycontrol"
  | "reddit"
  | "web"
  | "ai"
  | "filing"
  | "guidance";

const LABELS: Record<Source, string> = {
  bse: "BSE",
  nse: "NSE",
  yahoo: "Yahoo",
  google: "Google",
  bing: "Bing",
  moneycontrol: "Moneycontrol",
  reddit: "Reddit",
  web: "Web",
  ai: "AI",
  filing: "Filing",
  guidance: "Guidance",
};

export function SourceBadge({
  source,
  label,
  iconUrl,
  className,
}: {
  source: Source;
  label?: string;
  iconUrl?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs font-medium t-mid",
        className,
      )}
    >
      {iconUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={iconUrl}
          alt=""
          aria-hidden
          width={12}
          height={12}
          className="h-3 w-3 rounded-sm object-cover"
          loading="lazy"
        />
      )}
      {label ?? LABELS[source]}
    </span>
  );
}
