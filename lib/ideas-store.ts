import { APP_NAME, CONTACT_EMAIL } from "@/lib/constants";
import { countUse } from "@/lib/auth/limits";
import { sendEmail } from "@/lib/email";
import { siteUrl } from "@/lib/seo";
import { getServiceClient } from "@/lib/supabase/service";
import { isIdea, type Counts, type Told } from "@/lib/ideas";

/** Votes for each idea, or null when they cannot be read just now. */
export async function ideaVotes(): Promise<Counts | null> {
  const db = getServiceClient();
  if (!db) return null;
  const { data, error } = await db.rpc("idea_counts").then((r) => r, () => ({ data: null, error: true }));
  if (error || !data) return null;
  return Object.fromEntries((data as { idea: string; votes: number | string }[]).filter((r) => isIdea(r.idea)).map((r) => [r.idea, Number(r.votes)]));
}

/** One vote for each device on each idea, however often it is sent. Says how many there are now. */
export async function vote(idea: string, device: string, on: boolean): Promise<number | null> {
  const db = getServiceClient();
  if (!db) return null;
  const done = await (on ? db.from("idea_votes").upsert({ idea, device }, { onConflict: "idea,device", ignoreDuplicates: true }) : db.from("idea_votes").delete().eq("idea", idea).eq("device", device)).then((r) => !r.error, () => false);
  return done ? ((await ideaVotes())?.[idea] ?? 0) : null;
}

const safe = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** No more than this many a day reach the inbox. The rest are still kept in the database. */
const MAILS_A_DAY = 60;

/** Kept in the database and sent to our inbox, where a reply goes straight back to them. False only when neither worked. */
export async function tell({ words, page, email }: Told): Promise<boolean> {
  const db = getServiceClient();
  const kept = !!db && (await db.from("feedback").insert({ words, page, email }).then((r) => !r.error, () => false));
  const roomToday = (await countUse("feedback-mails", 86_400).catch(() => 1)) <= MAILS_A_DAY;
  const mailed = roomToday && (await sendEmail({
    to: CONTACT_EMAIL,
    subject: `${APP_NAME}: someone wrote from ${page}`,
    replyTo: email ?? undefined,
    text: `${words}\n\nPage: ${siteUrl()}${page}\n${email ? `Reply to: ${email}` : "They left no address."}`,
    html: `<p style="font-size:17px;line-height:1.6;white-space:pre-wrap">${safe(words)}</p><p style="color:#4c5464">Page: <a href="${safe(siteUrl() + page)}">${safe(page)}</a><br>${email ? `Press reply to answer ${safe(email)}.` : "They left no address."}</p>`,
  }).then((r) => r.ok, () => false));
  return kept || mailed;
}
