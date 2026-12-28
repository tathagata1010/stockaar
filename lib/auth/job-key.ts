import { createHash, timingSafeEqual } from "node:crypto";

const digest = (s: string) => createHash("sha256").update(s).digest();

/** Compares two secrets in the same time however much of them matches, so the answer gives nothing away. */
export const sameSecret = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

/** Whether a request carries CRON_SECRET: the scheduled jobs and the admin tools. Without a secret, only a developer's own computer gets in. */
export function isJob(request: { headers: Pick<Headers, "get"> }): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production" && !process.env.VERCEL;
  return sameSecret(request.headers.get("authorization") ?? "", `Bearer ${secret}`);
}
