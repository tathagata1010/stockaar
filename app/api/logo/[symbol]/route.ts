import logos from "@/lib/logo-domains.json";
import { iconUrl } from "@/lib/logo-source";
import { symbolParam } from "@/lib/utils";

const WEEK = 7 * 86_400;

/** Company logos from our own address: cached at the edge, and no third party sees who is browsing what. */
export async function GET(_req: Request, props: { params: Promise<{ symbol: string }> }) {
  const symbol = symbolParam((await props.params).symbol);
  const source = Object.hasOwn(logos, symbol) ? (logos as Record<string, string>)[symbol] : null;
  if (!source) return new Response(null, { status: 404, headers: { "Cache-Control": `public, max-age=${WEEK}` } });
  const res = await fetch(iconUrl(source), { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0" }, next: { revalidate: 4 * WEEK } }).catch(() => null);
  const type = res?.headers.get("content-type") ?? "";
  // SVG can carry scripts, so only plain image formats are passed on.
  if (!res?.ok || !/^image\/(png|jpeg|webp|gif|x-icon|vnd\.microsoft\.icon)/.test(type)) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "public, max-age=3600" } });
  }
  return new Response(await res.arrayBuffer(), {
    headers: { "Content-Type": type, "Cache-Control": `public, max-age=${WEEK}, s-maxage=${4 * WEEK}, stale-while-revalidate=${4 * WEEK}` },
  });
}
