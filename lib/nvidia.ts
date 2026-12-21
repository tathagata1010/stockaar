import { modelId, pickModelChain } from "@/lib/ai/models";

export function isNvidiaConfigured(): boolean {
  return !!process.env.NVIDIA_API_KEY;
}

/** Label stored with generated text: the first-choice model for summaries. */
export const NVIDIA_MODEL = ((first) => (first ? modelId(first) : "none"))(pickModelChain("brief")[0]);
