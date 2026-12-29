import { siteUrl } from "@/lib/seo";
import { NextResponse } from "next/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { sendEmail } from "@/lib/email";
import { checkAndIncrement, clientIp } from "@/lib/doctor/rate-limit";
import { CONTACT_EMAIL } from "@/lib/constants";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  let body: { email?: string; source?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  const email = String(body.email ?? "").trim().toLowerCase();
  const source = String(body.source ?? "landing").slice(0, 32);

  if (!EMAIL_RE.test(email) || email.length > 254) {
    return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  }

  const { ok } = await checkAndIncrement({ key: `newsletter:ip:${clientIp(req)}`, limit: 10 }).catch(() => ({ ok: true }));
  if (!ok) return NextResponse.json({ error: "Too many signups from your network today." }, { status: 429 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ error: "Server not configured." }, { status: 500 });
  }

  const admin = createServiceClient(url, serviceKey, { auth: { persistSession: false } });

  const { data: existing } = await admin
    .from("newsletter_subscribers")
    .select("id, status, unsubscribe_token")
    .eq("email", email)
    .maybeSingle();

  let token = existing?.unsubscribe_token as string | undefined;

  if (existing) {
    // Already subscribed: do not re-send the welcome mail, or anyone could spam this address.
    // The answer is the same for every address, so it does not show who is on the list.
    if (existing.status === "active") return NextResponse.json({ ok: true, status: "subscribed" });
    if (existing.status !== "active") {
      await admin
        .from("newsletter_subscribers")
        .update({ status: "active", unsubscribed_at: null })
        .eq("id", existing.id);
    }
  } else {
    const { data: inserted, error } = await admin
      .from("newsletter_subscribers")
      .insert({ email, source })
      .select("unsubscribe_token")
      .single();
    if (error) {
      return NextResponse.json({ error: "Could not subscribe right now." }, { status: 500 });
    }
    token = inserted?.unsubscribe_token as string;
  }

  // Fire-and-forget welcome (don't block response on Resend latency)
  const site = siteUrl();
  const unsubUrl = `${site}/api/newsletter/unsubscribe?t=${token}`;
  sendEmail({
    to: email,
    subject: "You are on the list",
    replyTo: CONTACT_EMAIL,
    html: `<!doctype html><html lang="en"><body style="margin:0;padding:24px 12px;background:#f9f8f5;color:#12161e;font-family:'IBM Plex Sans',-apple-system,'Segoe UI',Roboto,sans-serif">
  <div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e5e3dc;padding:24px">
    <div style="font-size:19px;font-weight:600">bazaard<span style="color:#e08c00">&#9679;</span>ts</div>
    <p style="margin:16px 0 0;font-size:17px;line-height:1.5">Each weekday morning you will get one thing worth knowing about the Indian market, with a picture, in under a minute.</p>
    <p style="margin:12px 0 18px;font-size:15px;line-height:1.5;color:#4c5464">Until then, here is today's.</p>
    <a href="${site}/dashboard?via=newsletter" style="display:inline-block;background:#1a2742;color:#fff;text-decoration:none;padding:11px 18px;border-radius:8px;font-size:15px;font-weight:600">See the market today</a>
    <p style="margin:22px 0 0;font-size:15px;line-height:1.5">One question: what do you find hardest when you look at a company? Reply in a line. A person reads it, and it decides what gets built next.</p>
    <p style="margin:24px 0 0;font-size:12px;color:#4c5464;line-height:1.6">For informational purposes only. Not investment advice.<br>
    One email each weekday. <a href="${unsubUrl}" style="color:#4c5464">Unsubscribe in one click</a>.</p>
  </div>
</body></html>`,
  }).catch(() => {});

  return NextResponse.json({ ok: true, status: "subscribed" });
}
