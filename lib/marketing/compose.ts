// Turns inputs into a bundle of finished posts, once per run. Stories that break a
// rule are dropped with a note rather than published, so a bad day means fewer
// posts, never a non-compliant one.
import { postProblems, storyProblems, toPost } from "./channels";
import { explainStock, rewriteChanges } from "./explain";
import type { MarketingInputs } from "./inputs";
import type { Memory } from "./store";
import { businessLines, buzzStory, callsStory, pickStock, scansStory, stockStory, trackRecordStory, weekStory, whatsNewStory, wrapStory } from "./stories";
import { shortStory } from "./short";
import type { Today } from "./today";
import { offeringFor, offeringStory } from "./offerings";
import { BUNDLE_VERSION, type Bundle, type Post, type Story } from "./types";

type Opts = { ai?: boolean };

/** The day's video, written out for each network. The video itself is made from the plan by film.ts. */
export function buildShort(today: Today): Bundle {
  return { ...finish("short", today.plan.date, [shortStory(today.plan, today.voice)], today.notes, today.modelCalls), film: { plan: today.plan, voice: today.voice } };
}

function finish(task: string, date: string, stories: (Story | null)[], notes: string[], modelCalls: number): Bundle {
  const posts: Post[] = [];
  for (const s of stories) {
    if (!s) continue;
    const bad = storyProblems(s);
    if (bad.length) {
      notes.push(`dropped ${s.id}: ${bad.join("; ")}`);
      continue;
    }
    const post = toPost(s);
    const issues = postProblems(post);
    if (issues.length) {
      notes.push(`dropped ${s.id}: ${issues.join("; ")}`);
      continue;
    }
    posts.push(post);
  }
  return { version: BUNDLE_VERSION, task, date, builtAt: Date.now(), posts, modelCalls, notes };
}

/** The trading day's posts: market wrap and stock of the day for the next morning, scans and calls for the evening. */
export async function buildDaily(inp: MarketingInputs, memory: Memory, opts: Opts = {}): Promise<Bundle> {
  const notes: string[] = [];
  if (inp.dataAsOf && inp.dataAsOf < inp.session) notes.push(`scan figures are for ${inp.dataAsOf}, the session was ${inp.session}`);
  const pick = pickStock(inp, memory);
  let intro: string | null = null;
  let calls = 0;
  if (pick) {
    const asked = await explainStock(businessLines(pick), opts);
    if (asked.called) calls++;
    if (asked.why) notes.push(`stock explainer from the template: ${asked.why}`);
    intro = asked.text;
  } else notes.push("no company stood out for a stock of the day");
  const stories = [wrapStory(inp), pick ? stockStory(inp, pick, intro) : null, scansStory(inp), callsStory(inp, memory), buzzStory(inp)];
  if (!stories[2]) notes.push("no scan with a track record had stocks today");
  if (!stories[3]) notes.push("no new earnings call with a change worth posting");
  if (!stories[4]) notes.push("forum and headline counts were not available");
  return finish("daily", inp.session, stories, notes, calls);
}

export function buildWeekly(inp: MarketingInputs): Bundle {
  const s = weekStory(inp);
  return finish("weekly", inp.week?.asOf ?? inp.session, [s], s ? [] : ["no weekly figures yet"], 0);
}

/** One feature of the site a day, with a screen recording made separately. Needs no market data. */
export function buildOffering(date: string, feature = offeringFor(date)): Bundle {
  return finish("offering", date, [offeringStory(feature, date)], [], 0);
}

export function buildMonthly(inp: MarketingInputs): Bundle {
  const s = trackRecordStory(inp);
  return finish("monthly", inp.session, [s], s ? [] : ["fewer than four scans have a track record"], 0);
}

export async function buildWhatsNew(changes: string[], date: string, opts: Opts = {}): Promise<Bundle> {
  const { lines, called } = await rewriteChanges(changes, opts);
  const s = whatsNewStory(lines, date);
  return finish("whats-new", date, [s], s ? [] : ["nothing a visitor would notice changed this week"], called ? 1 : 0);
}

/** Once a post is out, remember what it used so tomorrow's posts pick something else. */
export function remember(memory: Memory, post: Post): Memory {
  const stock = post.covers?.stock;
  const short = post.covers?.short;
  return {
    ...memory,
    featuredStocks: stock && !memory.featuredStocks.includes(stock) ? [...memory.featuredStocks, stock] : memory.featuredStocks,
    shorts: short && !memory.shorts.some((s) => s.date === post.date && s.symbol === short) ? [...memory.shorts, { date: post.date, symbol: short }] : memory.shorts,
    featuredCalls: { ...memory.featuredCalls, ...(post.covers?.calls ?? {}) },
  };
}
