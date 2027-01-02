import { sideOf } from "@/lib/alerts/pause";
import type { Triggers, TriggerKind } from "@/lib/alerts/schema";
import { APP_NAME } from "@/lib/constants";
import { SEBI_BANNED_RE } from "@/lib/sebi";

// What a notification says. Fixed sentences about what happened, never a model's words: this is read
// at a glance on a locked phone, with no disclaimer beside it. Somebody's private note on an alert is
// left out for the same reason, since others can see that screen.

export type Note = { title: string; body: string; /** Where a tap leads, on this site. */ to: string; /** A newer one with the same tag takes the place of the older. */ tag: string };
type Fired = {
  id: string; symbol: string; kinds: TriggerKind[]; triggers: Triggers;
  snapshot: { price: number; changePct: number; volume?: number; avg20dVolume?: number };
  news?: { title: string; publisher: string }; filing?: { subject: string; summary?: string | null }; /** How many came at once. `filing` is the one that matters most. */ filings?: number;
};

/** Other people's words that urge a trade: a broker's headline, a tip. "Buyback" is a fact and stays. */
const URGES = /\b(buy(s|ing)?|sell(s|ing)?|recommend\w*|accumulate|stop.?loss|(price )?targets?|multibaggers?|should you)\b/i;
const plain = (s: string | null | undefined) => { const t = s?.replace(/\s+/g, " ").trim(); return t && !URGES.test(t) && !SEBI_BANNED_RE.test(t) ? t : null; };
const cut = (s: string, most = 160) => (s.length <= most ? s : `${s.slice(0, most - 1).replace(/\s+\S*$/, "")}…`);
const inr = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const pct = (n: number) => `${Math.abs(n).toFixed(1)}%`;
const ALSO: Record<TriggerKind, string> = { price: "your price was reached", move: "a big move", volume: "heavy volume", news: "news", filing: "a filing" };

export function alertNote({ id, symbol, kinds, triggers, snapshot: { price, changePct, volume, avg20dVolume }, news, filing, filings = 1 }: Fired): Note {
  const day = Math.abs(changePct) < 0.05 ? "no change today" : `${changePct > 0 ? "up" : "down"} ${pct(changePct)} today`, now = `${inr(price)} at the last check, ${day}.`;
  const say: Record<TriggerKind, () => [string, string]> = {
    price: () => [triggers.price ? `${symbol} is ${triggers.price.condition} ${inr(triggers.price.target)}` : `${symbol} reached your price`, now],
    move: () => [`${symbol} is ${changePct >= 0 ? "up" : "down"} ${pct(changePct)} today`, `${inr(price)} at the last check.`],
    volume: () => [`Heavy trading in ${symbol}`, `${volume && avg20dVolume ? `${(volume / avg20dVolume).toFixed(1)} times the usual number of shares. ` : ""}${now}`],
    news: () => [`${symbol} is in the news`, plain(news?.title) ?? `A new headline${news?.publisher ? ` from ${news.publisher}` : ""}.`],
    filing: () => [filings > 1 ? `${filings} new filings from ${symbol}` : `New filing from ${symbol}`, plain(filing?.summary) ?? plain(filing?.subject) ?? "Filed with the exchange."],
  };
  const [title, body] = say[kinds[0]](), also = kinds.slice(1).map((k) => ALSO[k]);
  // A later price takes the place of an earlier one on the phone, but not of news or a filing still unread there.
  return { title, body: cut(body) + (also.length ? ` Also: ${also.join(", ")}.` : ""), to: `/stock/${encodeURIComponent(symbol)}`, tag: sideOf(kinds[0]) === "market" ? id : `read-${id}` };
}

/** Sent at once to a device that was just turned on, so its owner sees that it works. */
export const helloNote = (): Note => ({ title: "Notifications are on", body: `Your ${APP_NAME} alerts will arrive like this one.`, to: "/alerts", tag: "hello" });
