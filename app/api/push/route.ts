import { NextResponse } from "next/server";
import { z } from "zod";
import { failed } from "@/lib/api";
import { allowed, TOO_MANY } from "@/lib/auth/limits";
import { requireUser } from "@/lib/auth/user";
import { clientIp } from "@/lib/doctor/rate-limit";
import { deviceName, MAX_DEVICES, pushAddress } from "@/lib/push/address";
import { DEVICE_COLUMNS } from "@/lib/push/devices";
import { pushKeys, pushTo } from "@/lib/push/send";
import { helloNote } from "@/lib/push/words";

// The devices that ring when this person's alerts go off.

/** What the browser gives us: an address at its maker's service, and two keys of fixed length. */
const Subscription = z.object({
  endpoint: z.string().max(1000),
  keys: z.object({ p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}$/), auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/) }),
});

export async function GET(request: Request) {
  const me = await requireUser(request);
  if (me instanceof NextResponse) return me;
  const { supabase, user } = me;
  const { data, error } = await supabase.from("push_devices").select(DEVICE_COLUMNS).eq("user_id", user.id).order("created_at", { ascending: true });
  if (error) return failed("push:list", error);
  return NextResponse.json({ data: { key: pushKeys()?.publicKey ?? null, devices: data } });
}

export async function POST(request: Request) {
  const me = await requireUser(request);
  if (me instanceof NextResponse) return me;
  const { supabase, user } = me;
  if (!pushKeys()) return NextResponse.json({ error: "Notifications are not set up on this site yet." }, { status: 503 });

  const parsed = Subscription.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !pushAddress(parsed.data.endpoint)) return NextResponse.json({ error: "This browser uses a notification service we do not know." }, { status: 400 });
  if (!(await allowed("device", { ip: clientIp(request), account: user.id }))) return NextResponse.json({ error: TOO_MANY }, { status: 429 });

  const { endpoint, keys: { p256dh, auth } } = parsed.data;
  const { data, error } = await supabase.from("push_devices")
    .insert({ user_id: user.id, name: deviceName(request.headers.get("user-agent") ?? ""), endpoint, p256dh, auth })
    .select(DEVICE_COLUMNS).single();
  if (error?.hint === "device_limit") return NextResponse.json({ error: `You have ${MAX_DEVICES} devices already. Turn one off first.` }, { status: 403 });
  if (error) return failed("push:add", error);

  // One is sent at once. It shows what will come, and finds out now rather than at the first alert if nothing gets through.
  if ((await pushTo({ endpoint, p256dh, auth }, helloNote())) === "gone") {
    await supabase.from("push_devices").delete().eq("id", data.id).eq("user_id", user.id);
    return NextResponse.json({ error: "Your browser's notification service turned this down. Try once more." }, { status: 502 });
  }
  return NextResponse.json({ data });
}

/** All of them at once. */
export async function DELETE(request: Request) {
  const me = await requireUser(request);
  if (me instanceof NextResponse) return me;
  const { supabase, user } = me;
  const { error } = await supabase.from("push_devices").delete().eq("user_id", user.id);
  if (error) return failed("push:clear", error);
  return NextResponse.json({ data: { off: true } });
}
