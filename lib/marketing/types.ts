// Shapes shared by the marketing engine. A Story is what a post says; channels.ts
// writes it out for each network; card.tsx draws its picture.

import type { ShortPlan } from "./short";

/** Where a post can go. AUTO_CHANNELS post by themselves once their keys are set; Reddit and WhatsApp are copied by hand. */
export const CHANNELS = ["telegram", "discord", "bluesky", "mastodon", "x", "linkedin", "facebook", "instagram", "youtube", "reddit", "whatsapp"] as const;
export type Channel = (typeof CHANNELS)[number];
export const AUTO_CHANNELS = ["telegram", "discord", "bluesky", "mastodon", "x", "linkedin", "facebook", "instagram", "youtube"] as const satisfies readonly Channel[];
export type AutoChannel = (typeof AUTO_CHANNELS)[number];

/**
 * When a post goes out. Morning: the last session's wrap. Evening: what today's close turned up.
 * Short: the day's news as a video, soon after the close. Talk: a second one, on what everybody talks about.
 */
export type Slot = "morning" | "midday" | "evening" | "short" | "talk" | "weekly" | "whats-new" | "monthly";

export type StoryKind = "wrap" | "stock" | "scans" | "calls" | "buzz" | "short" | "talk" | "offering" | "week" | "whats-new" | "track-record";

export type Tone = "up" | "down" | null;

export type CardSpec = {
  kicker: string;
  title: string;
  facts?: { label: string; value: string; tone?: Tone }[];
  /** `widths` are relative column widths; the first column is widest by default. */
  table?: { head: string[]; rows: { cells: string[]; tones?: Tone[] }[]; align?: ("left" | "right")[]; widths?: number[] };
  note?: string;
};

export type Story = {
  id: StoryKind;
  slot: Slot;
  /** The session or week the numbers belong to, YYYY-MM-DD. */
  date: string;
  /** Site path the post links to, without the host. */
  path: string;
  /** One line that works on its own. */
  headline: string;
  /** A short line for video titles (YouTube Shorts); without it the title is built from the card and headline. */
  hook?: string;
  /** Facts, one per line, each true on the linked page. */
  points: string[];
  /** Words before the link, such as "Every rule and the full list:". */
  cta: string;
  /** Longer paragraphs for Reddit and LinkedIn: how the numbers are worked out and their limits. */
  method: string[];
  /** Hashtags, the topic's own first: X takes two, most others three, Instagram and YouTube five. */
  tags: string[];
  /** What people type to find this, the most usual first. The first one closes the video's title; YouTube gets them all as search words. */
  words?: string[];
  card: CardSpec;
  /** Describes the card for screen readers. */
  alt: string;
  /** What this post used up, remembered once it is published so later posts do not repeat it. */
  covers?: { stock?: string; calls?: Record<string, string>; offering?: string; short?: string };
  /** The language it is spoken and written in; English when left out. Networks show a post to people who read its language. */
  lang?: "en" | "hi";
  /** Choices made for this post (its opening, topic, voice), so results can be compared by them. */
  traits?: Record<string, string>;
};

export type ChannelPost = {
  /** One post, or the first of a thread. */
  text: string;
  /** Replies that follow the first post, for Bluesky. */
  thread?: string[];
  /** Reddit needs a title apart from the body. */
  title?: string;
  /** The tagged link used in this version. */
  link: string;
};

export type Post = Story & { channels: Record<Channel, ChannelPost> };

/** Raise this when the posts' wording or channels change, so saved ones are written again. */
export const BUNDLE_VERSION = 4;

export type Bundle = {
  version: number;
  /** Which run made it: "daily", "short", "talk", "weekly", "whats-new" or "monthly". */
  task: string;
  date: string;
  builtAt: number;
  posts: Post[];
  /** Model calls this bundle used. Kept so a reader can see the engine stays frugal. */
  modelCalls: number;
  notes: string[];
  /** What the day's video is made from. */
  film?: { plan: ShortPlan };
};
