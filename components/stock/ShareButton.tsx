import { Share2 } from "lucide-react";
import { Send } from "@/components/share/Send";

export function ShareButton({ symbol, name, small = false }: { symbol: string; name: string; /** The icon alone. */ small?: boolean }) {
  const of = `/stock/${encodeURIComponent(symbol)}`, title = `${name} (${symbol}): price, results and owners in plain words.`;
  return small ? <Send of={of} title={title} label="Share" className="flex h-10 w-10 items-center justify-center rounded-full t-mid hover:bg-bg-2"><Share2 aria-hidden className="h-5 w-5" /></Send> : <Send of={of} title={title} />;
}
