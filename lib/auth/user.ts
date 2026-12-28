import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { devLogin } from "./dev";
import { fromThisSite } from "./same-site";
import { whoIs, type Me, type Who } from "./who";

/** Asked once per request, however many parts of a page need it. */
export const currentUser = cache(async (): Promise<Who> => whoIs(await createClient()));

/** For APIs: the person asking, or the reply that turns them away. */
export async function requireUser(request: Request): Promise<Me | NextResponse> {
  if (!fromThisSite(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const who = await currentUser();
  if (who.state === "in") return who.me;
  return NextResponse.json({ error: who.state === "code" ? "Enter your two-step code first." : "unauthorized" }, { status: 401 });
}

/** For tools open to everyone that also save something for people with an account. */
export async function readerOf(request: Request): Promise<Me | null> {
  if (!fromThisSite(request)) return null;
  const who = await currentUser();
  return who.state === "in" ? who.me : null;
}

/**
 * For personal pages. The proxy has usually sent visitors to the login already; this holds if it
 * ever does not run. Null only on a developer's own computer, where these pages open without an account.
 */
export async function pageUser(path: string): Promise<Me | null> {
  const who = await currentUser();
  if (who.state === "in") return who.me;
  if (who.state === "code") redirect(`/auth/two-step?next=${encodeURIComponent(path)}`);
  if (devLogin) return null;
  redirect(`/auth/login?next=${encodeURIComponent(path)}`);
}
