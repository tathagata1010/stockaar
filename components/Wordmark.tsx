import { APP_NAME } from "@/lib/constants";
import { cn } from "@/lib/utils";

/** "bazaardots" in ink, with the o of "dots" as one marigold dot. The letter is still there, unseen: a search engine reads these letters as the name of the site, and "bazaardts" is not it. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span role="img" aria-label={APP_NAME} className={cn("whitespace-nowrap text-xl font-semibold leading-none tracking-tight", className)}>
      <span aria-hidden>bazaard<span className="drop-in mx-[0.05em] inline-block h-[0.54em] w-[0.54em] overflow-hidden rounded-full bg-mark text-transparent">o</span>ts</span>
    </span>
  );
}
