import { createHash } from "node:crypto";
import { redis } from "@/lib/redis";

// How often each login step may be tried. Two counts side by side: one for the network, set high
// because an Indian mobile network puts many people behind one address, and one for the account.
// Nobody can lock someone else out for long: the strict login count is for one account from one
// network, it clears in 15 minutes, and a password reset or Google still works meanwhile.
//
// The counts live in Redis. When Redis is away they are kept in this server's memory
// (lib/redis.ts), so limits loosen but never vanish, and Supabase's own limits stand behind them.
type Rule = { per: "network" | "account" | "both"; max: number; minutes: number };
export const LIMITS = {
  login: [{ per: "network", max: 60, minutes: 15 }, { per: "both", max: 8, minutes: 15 }, { per: "account", max: 60, minutes: 60 }],
  signup: [{ per: "network", max: 20, minutes: 60 }, { per: "account", max: 5, minutes: 60 }],
  // Reset links and confirmation emails: also keeps anyone from filling someone's inbox.
  email: [{ per: "network", max: 20, minutes: 60 }, { per: "account", max: 4, minutes: 60 }],
  link: [{ per: "network", max: 40, minutes: 15 }],
  // Six digits: at this rate a guess would take years.
  code: [{ per: "account", max: 8, minutes: 15 }],
  // Asking for the password again before a change to the account.
  prove: [{ per: "account", max: 8, minutes: 15 }],
  export: [{ per: "account", max: 10, minutes: 60 }],
  // Turning notifications on sends one at once, so this also limits how often our server can be made to send.
  device: [{ per: "account", max: 20, minutes: 60 }],
  // Open to people without an account, so only the network is counted.
  feedback: [{ per: "network", max: 20, minutes: 60 }],
  vote: [{ per: "network", max: 200, minutes: 60 }],
} as const satisfies Record<string, readonly Rule[]>;

export type Limited = keyof typeof LIMITS;

export const TOO_MANY = "Too many tries. Wait a few minutes, then try again.";

/** Addresses and emails are counted under a fingerprint, never as they are. */
const mark = (s: string) => createHash("sha256").update(`bd:${s}`).digest("hex").slice(0, 32);

/** One home or phone gets a whole block of IPv6 addresses, so they count as one. */
export function network(ip: string): string {
  if (!ip.includes(":")) return ip;
  const v4 = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (v4) return v4[1];
  const [head, tail] = ip.toLowerCase().split("::");
  const left = head ? head.split(":") : [], right = tail ? tail.split(":") : [];
  const all = ip.includes("::") ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return all.slice(0, 4).map((p) => p.replace(/^0+(?=.)/, "")).join(":");
}

const slotKey = (key: string, seconds: number, now: number) => `limit:${key}:${Math.floor(now / (seconds * 1000))}`;

/** Counts one use and says how many there have been in this stretch of time. */
export async function countUse(key: string, seconds: number, now = Date.now()): Promise<number> {
  const slot = slotKey(key, seconds, now);
  const used = (await redis.incr(slot)) as number;
  if (used === 1) await redis.expire(slot, seconds);
  return used;
}

type Who = { ip: string; account?: string };
function countersFor(what: Limited, who: Who): { key: string; seconds: number; max: number; per: Rule["per"] }[] {
  const from = network(who.ip), account = who.account?.trim().toLowerCase();
  return (LIMITS[what] as readonly Rule[]).filter((r) => r.per === "network" || account).map((r) => {
    const id = r.per === "network" ? from : r.per === "account" ? account! : `${from}|${account}`;
    return { key: `${what}:${r.per}:${mark(id)}`, seconds: r.minutes * 60, max: r.max, per: r.per };
  });
}

/** Counts this try and says whether it may go ahead. */
export async function allowed(what: Limited, who: Who): Promise<boolean> {
  const tries = await Promise.all(countersFor(what, who).map(async (c) => (await countUse(c.key, c.seconds)) <= c.max));
  return tries.every(Boolean);
}

/** Starts an account's count again, once its owner has proved themselves another way. */
export async function forgetTries(what: Limited, who: Who): Promise<void> {
  const now = Date.now();
  await redis.del(...countersFor(what, who).filter((c) => c.per !== "network").map((c) => slotKey(c.key, c.seconds, now)));
}
