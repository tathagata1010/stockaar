import { Disclaimer } from "./Disclaimer";
import { NextSteps } from "./NextSteps";
import { SendRow } from "./share/SendRow";
import { APP_NAME, APP_TAGLINE } from "@/lib/constants";
import type { PageId } from "@/lib/journeys";

/** The end of every page: a way to send it on, the disclaimer, then the same next steps. `page` picks the steps that follow from it (lib/journeys.ts). */
export function PageFooter({ page, disclaimerVariant }: { page: PageId; disclaimerVariant?: "default" | "bold" }) {
  return (
    <>
      <SendRow title={`${APP_NAME}: ${APP_TAGLINE}`} />
      <Disclaimer variant={disclaimerVariant} className="mt-4" />
      <NextSteps page={page} />
    </>
  );
}
