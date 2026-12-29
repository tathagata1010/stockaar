import { Share2 } from "lucide-react";
import { Send } from "@/components/share/Send";

/** Sends a game's result. The link to the game goes under it, so `text` has none of its own. */
export const ShareText = ({ text, of, label = "Challenge a friend" }: { text: string; of: string; label?: string }) => <Send of={of} title={text} text={text} className="btn-brand !min-h-11"><Share2 aria-hidden className="h-4 w-4" />{label}</Send>;
