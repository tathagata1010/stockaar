import { cardOf, sayOf } from "@/lib/cards";
import { drawCard, SHAPES, type Shape } from "@/lib/card-art";

export const dynamic = "force-dynamic";

/**
 * The picture for a page: /card?of=/scans/fresh-52-week-highs&shape=wide|square|tall, or shape=words
 * for the sentence that goes with it. Kept outside /api, which robots.txt closes to the crawlers
 * that make link previews. The CDN keeps each one, as it does pages (next.config.js).
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, shape = q.get("shape") ?? "wide", card = await cardOf(q.get("of"));
  if (shape === "words") return Response.json({ data: { say: sayOf(card) } }, { headers: { "Cache-Control": "public, max-age=300" } });
  const image = await drawCard(card, shape in SHAPES ? (shape as Shape) : "wide");
  image.headers.set("Cache-Control", "public, max-age=300");
  return image;
}
