// The name and logo the posts carry. Both follow the site's own name, so a new name on the
// site is a new name here. MARKETING_BRAND is for trying one out in a draft.
import { APP_NAME } from "@/lib/constants";

// The old name is written with a Hindi letter in its logo; in a sentence it is plain.
export const BRAND: string = process.env.MARKETING_BRAND?.trim() || (/^stoc/i.test(APP_NAME) ? "Stockaar" : APP_NAME);

/** The logo as HTML. `.dot` is the marigold dot that a video's dots fly into; it is styled in stage.css. */
export const wordmark = (name = BRAND): string =>
  name === "Bazaardots" ? 'bazaard<i class="dot"></i>ts' : name === "Stockaar" ? 'stoc<i class="ka">\u0915</i>aar<i class="dot end"></i>' : `${name.replace(/[&<>"]/g, "").toLowerCase()}<i class="dot end"></i>`;
