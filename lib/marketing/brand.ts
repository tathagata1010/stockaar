// The name and logo the posts carry. Both follow the site's own name, so a new name on the
// site is a new name here. MARKETING_BRAND is for trying one out in a draft.
import { APP_NAME } from "@/lib/constants";

export const BRAND: string = process.env.MARKETING_BRAND?.trim() || APP_NAME;

/** Who speaks in every video: one Indian man, chosen by ear. scripts/marketing/voice.py makes him. */
export const VOICE = "Siddhant";

/** The logo as HTML. `.dot` is the marigold dot that a video's dots fly into; it is styled in stage.css. */
export const wordmark = (name = BRAND): string =>
  name === "Bazaardots" ? 'bazaard<i class="dot"></i>ts' : `${name.replace(/[&<>"]/g, "").toLowerCase()}<i class="dot end"></i>`;
