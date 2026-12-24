import { Disclaimer } from "./Disclaimer";
import { NextSteps } from "./NextSteps";
import type { PageId } from "@/lib/journeys";

/** The end of every page: the disclaimer, then the same way on. `page` picks the steps that follow from it (lib/journeys.ts). */
export function PageFooter({ page, disclaimerVariant }: { page: PageId; disclaimerVariant?: "default" | "bold" }) {
  return (
    <>
      <Disclaimer variant={disclaimerVariant} className="mt-8" />
      <NextSteps page={page} />
    </>
  );
}
