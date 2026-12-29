// The weekday morning email. It says one thing worth knowing, shows it, and makes it easy to
// pass on. Plain tables and inline styles, since mail apps read little else.
import { APPS, sentLink } from "./came";
import { cardOf, sayOf } from "./cards";
import { APP_NAME, PLANS } from "./constants";
import { fieldOf } from "./field-data";
import { SYMBOL_META_BY_SYMBOL } from "./nse-symbols";
import { getScanData } from "./scan-data";
import { cardUrl } from "./seo";

export type BriefMover = { symbol: string; lastPrice: number; changePct: number };
export type BriefIndex = { name: string; price: number; changePct: number };
/** The part that is the same for everyone. */
export type Brief = { path: string; say: string; more?: string; next: { path: string; why: string; say: string } };

/** Something else to try, a different one each day. */
export const TRY: [path: string, why: string][] = [
  ["/play", "Two minutes with a cup of tea"], ["/concalls", "What management told investors"], ["/dots", "Today's puzzle"],
  ["/mood", "How nervous is the market?"], ["/funds", "If you hold mutual funds"], ["/tools/sip-calculator", "A sum worth doing once"], ["/results", "How companies did last quarter"],
];
/** What the site can do for someone, three at a time, the next three tomorrow. */
export const FEATURES: [name: string, does: string, path: string][] = [
  ["Ask for stocks in your own words", "English, Hindi or Hinglish. You see the filters it used.", "/screener"], ["Company stories", "Twelve companies a day, under a minute each.", "/watch"], ["Your portfolio, explained", "Your broker's file is read on your device, never uploaded.", "/tools/portfolio"],
  ["Every earnings call in three lines", "With the exact words behind each one.", "/concalls"], ["Calculators for every money question", "SIP, EMI, tax and more, with a picture for every answer.", "/calculators"], ["Made for you", "Companies like the ones you already look at.", "/you"],
];
const dayNo = (now: number) => Math.floor((now + 5.5 * 3_600_000) / 86_400_000);

/** A different finding each day, so the email is never the same two mornings running. */
export async function todaysBrief(now = Date.now()): Promise<Brief> {
  const data = await getScanData().catch(() => null), asks = (data && fieldOf(data)?.asks) || [], n = dayNo(now), [nextPath, why] = TRY[n % TRY.length];
  const path = asks.length ? asks[n % asks.length].href : "/dashboard", card = await cardOf(path), next = await cardOf(nextPath);
  return { path, say: sayOf(card), more: card.more, next: { path: nextPath, why, say: sayOf(next) } };
}
/** What is in the inbox before it is opened: the finding itself. */
export const briefSubject = (b: Brief) => b.say.match(/^.*?[.?!](?=\s|$)/)?.[0].replace(/\.$/, "") ?? b.say;

const safe = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const pct = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(1)}%`;
const tint = (n: number) => (n >= 0 ? "#087a48" : "#c4262e");
const FG = "#12161e", MID = "#4c5464", LINE = "#e5e3dc", MARK = "#e08c00", INK = "#1a2742";

export function buildBriefHtml({ brief, dateStr, indices, gainers, losers, siteUrl, unsubscribeUrl, isDemo = false }: {
  brief: Brief; dateStr: string; indices: BriefIndex[]; gainers: BriefMover[]; losers: BriefMover[]; siteUrl: string; unsubscribeUrl?: string; isDemo?: boolean;
}): string {
  const to = (path: string) => safe(sentLink(siteUrl, path, "newsletter")), forward = safe(APPS.whatsapp(brief.say, sentLink(siteUrl, brief.path, "whatsapp")));
  const from = (dayNo(Date.now()) % 2) * 3, three = FEATURES.slice(from, from + 3);
  const box = (inside: string) => `<tr><td style="padding:20px 24px;border-top:1px solid ${LINE}">${inside}</td></tr>`;
  const button = (href: string, words: string, solid: boolean) => `<a href="${href}" style="display:inline-block;margin:0 6px 8px 0;padding:11px 18px;border-radius:8px;border:1px solid ${solid ? INK : "#cbc8bf"};background:${solid ? INK : "#ffffff"};color:${solid ? "#ffffff" : FG};font-size:15px;font-weight:600;text-decoration:none">${words}</a>`;
  const list = (title: string, rows: BriefMover[]) => `<td style="width:50%;vertical-align:top;padding-right:12px"><div style="font-size:14px;font-weight:600;margin-bottom:6px">${title}</div>${rows.slice(0, 3).map((r) => `<div style="font-size:14px;line-height:1.7"><a href="${to(`/stock/${encodeURIComponent(r.symbol)}`)}" style="color:${FG};text-decoration:none">${safe(SYMBOL_META_BY_SYMBOL[r.symbol]?.name ?? r.symbol)}</a> <span style="color:${tint(r.changePct)};white-space:nowrap">${pct(r.changePct)}</span></div>`).join("")}</td>`;
  return `<!doctype html><html lang="en"><body style="margin:0;padding:24px 12px;background:#f9f8f5;color:${FG};font-family:'IBM Plex Sans',-apple-system,'Segoe UI',Roboto,sans-serif">
${isDemo ? `<p style="max-width:600px;margin:0 auto 12px;text-align:center;font-size:13px;color:${MID}">A preview of the weekday email. You are not on the list yet.</p>` : ""}
<table role="presentation" align="center" width="100%" style="max-width:600px;margin:0 auto;border-collapse:collapse;background:#ffffff;border:1px solid ${LINE}">
<tr><td style="padding:18px 24px"><table role="presentation" width="100%" style="border-collapse:collapse"><tr>
<td style="font-size:19px;font-weight:600"><a href="${to("/")}" style="color:${FG};text-decoration:none">bazaard<span style="color:${MARK}">&#9679;</span>ts</a></td><td style="text-align:right;font-size:13px;color:${MID}">${safe(dateStr)}</td></tr></table></td></tr>
<tr><td style="padding:0"><a href="${to(brief.path)}"><img src="${safe(`${siteUrl}${cardUrl(brief.path)}&d=${dayNo(Date.now())}`)}" alt="${safe(brief.say)}" width="600" style="display:block;width:100%;height:auto;border:0;border-top:1px solid ${LINE}"></a></td></tr>
<tr><td style="padding:18px 24px 14px;border-top:1px solid ${LINE}"><p style="margin:0 0 14px;font-size:17px;line-height:1.5">${safe(brief.say)}</p>${button(to(brief.path), "See which ones", true)}${button(forward, "Send to a friend on WhatsApp", false)}</td></tr>
${indices.length ? box(`<div style="font-size:14px;line-height:1.8">${indices.slice(0, 3).map((i) => `<span style="white-space:nowrap;margin-right:18px">${safe(i.name)} <b>${i.price.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</b> <span style="color:${tint(i.changePct)}">${pct(i.changePct)}</span></span>`).join(" ")}</div>`) : ""}
${gainers.length && losers.length ? box(`<table role="presentation" width="100%" style="border-collapse:collapse"><tr>${list("Rose most", gainers)}${list("Fell most", losers)}</tr></table>`) : ""}
${box(`<div style="font-size:14px;color:${MID}">${safe(brief.next.why)}</div><p style="margin:4px 0 10px;font-size:16px;line-height:1.5">${safe(brief.next.say)}</p><a href="${to(brief.next.path)}" style="font-size:15px;font-weight:600;color:${FG}">Open it</a>`)}
${box(`<div style="font-size:14px;font-weight:600;margin-bottom:8px">Also free on ${APP_NAME}</div>${three.map(([name, does, path]) => `<p style="margin:0 0 10px;font-size:15px;line-height:1.5"><a href="${to(path)}" style="color:${FG};font-weight:600">${safe(name)}</a><br><span style="font-size:14px;color:${MID}">${safe(does)}</span></p>`).join("")}`)}
<tr><td style="padding:20px 24px 14px;border-top:1px solid ${LINE};background:#f9f8f5"><div style="font-size:16px;font-weight:600">Pro is on its way, at ₹${PLANS.pro_monthly.priceMonthly} a month</div><p style="margin:6px 0 12px;font-size:14px;line-height:1.6;color:${MID}">Unlimited alerts and a watchlist as long as you like. Until it opens, everything is free and no card is asked for.</p>${button(to("/pricing"), "See what Pro adds", false)}</td></tr>
</table>
<p style="max-width:600px;margin:16px auto 0;text-align:center;font-size:12px;line-height:1.7;color:${MID}">For informational purposes only. Not investment advice. Prices are from the latest session.${unsubscribeUrl ? `<br>Something missing or wrong? Reply to this email. A person reads it.<br>One email each weekday. <a href="${safe(unsubscribeUrl)}" style="color:${MID}">Unsubscribe in one click</a>.` : isDemo ? `<br><a href="${to("/")}" style="color:${MID}">Get it every weekday</a>.` : ""}</p>
</body></html>`;
}
