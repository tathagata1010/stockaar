import { NextResponse } from "next/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { APP_NAME } from "@/lib/constants";

export const dynamic = "force-dynamic";

const page = (status: number, title: string, body: string) =>
  new NextResponse(htmlPage(title, body), { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" } });

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("t") ?? "";
  if (!/^[0-9a-f-]{32,36}$/.test(token)) return page(400, "Link not complete", "This unsubscribe link is missing something. Open it again from the email.");

  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!sbUrl || !serviceKey) return page(500, "Try again later", "We could not reach the mailing list just now.");

  // The person has no account to log in to: the long random code in their own email is the proof.
  const admin = createServiceClient(sbUrl, serviceKey, { auth: { persistSession: false } });
  const { data, error } = await admin
    .from("newsletter_subscribers")
    .update({ status: "unsubscribed", unsubscribed_at: new Date().toISOString() })
    .eq("unsubscribe_token", token)
    .select("email")
    .maybeSingle();

  if (error) return page(500, "Try again later", "We could not reach the mailing list just now.");
  if (!data) return page(404, "Link expired", "We couldn't find that subscription.");
  return page(200, "You're unsubscribed", `${data.email} will no longer receive the daily brief.`);
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Both texts can hold what someone typed, so they are always made harmless here. */
function htmlPage(title: string, body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)}: ${APP_NAME}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font-family:Inter,system-ui,sans-serif;background:#f9f8f5;color:#1a1d23;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:24px;box-sizing:border-box}
.card{max-width:480px;background:#fff;border:1px solid #e4e1d9;border-radius:16px;padding:32px;text-align:center}
h1{margin:0 0 12px;font-size:22px}
p{margin:0;color:#5b6070;line-height:1.55;overflow-wrap:anywhere}
a{display:inline-block;margin-top:20px;color:inherit}</style></head>
<body><div class="card"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(body)}</p><a href="/">Back to ${APP_NAME}</a></div></body></html>`;
}
