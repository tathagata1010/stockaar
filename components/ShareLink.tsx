import { Send } from "@/components/share/Send";

/** Sends the page being read, or `of`. */
export const ShareLink = ({ title, of }: { title: string; of?: string }) => <Send title={title} of={of} />;
