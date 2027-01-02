// Turning notifications on and off on the device somebody is holding. Runs in the browser.
import { isInstalled } from "@/components/InstallCard";
import { phoneOf } from "@/lib/install";
import type { Around } from "./can";

export type Mine = { id: string; name: string; created_at: string };
/** Which of a person's devices this browser is. Its address is kept beside the number, because a browser may give out a new one. */
const KEY = "stockaar:push-device";
const kept = (): { id: string; at: string } | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; } };
const keep = (v: { id: string; at: string } | null) => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch { /* storage is off */ } };

const able = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export const around = (): Around => ({ phone: phoneOf(navigator.userAgent, navigator.maxTouchPoints), installed: isInstalled(), able: able(), permission: "Notification" in window ? Notification.permission : null });

const current = async () => (able() ? (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? null : null);
const call = async <T,>(path: string, method: string, body?: unknown): Promise<T> => {
  const res = await fetch(path, { method, cache: "no-store", headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20_000) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Something went wrong. Try again in a minute.");
  return json.data as T;
};

/** This person's devices, which of them is this browser, and our key. */
export async function look(): Promise<{ key: string | null; devices: Mine[]; here: string | null }> {
  const { key, devices } = await call<{ key: string | null; devices: Mine[] }>("/api/push", "GET"), sub = await current(), me = kept();
  const listed = !!me && devices.some((d) => d.id === me.id);
  if (sub && listed && sub.endpoint === me.at && Notification.permission === "granted") return { key, devices, here: me.id };
  // Left from somebody who used this browser before, or turned off from another device: nothing should reach it any more.
  if (sub) await sub.unsubscribe().catch(() => false);
  // The other way round: our list still has it, but the browser has let go of it.
  if (listed) await call(`/api/push/${me.id}`, "DELETE").catch(() => {});
  keep(null);
  return { key, devices: listed ? devices.filter((d) => d.id !== me.id) : devices, here: null };
}

/** Call it straight from a tap: that is the only time a browser lets a page ask. Null when its owner did not say yes. */
export async function turnOn(key: string): Promise<Mine | null> {
  if ((await Notification.requestPermission()) !== "granted") return null;
  await navigator.serviceWorker.register("/sw.js");
  const { pushManager } = await navigator.serviceWorker.ready;
  // One made for an older key of ours would never ring.
  await (await pushManager.getSubscription())?.unsubscribe();
  const sub = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }).catch(() => { throw new Error("This browser could not reach its notification service. Your alerts still come by email."); });
  try {
    const mine = await call<Mine>("/api/push", "POST", sub.toJSON());
    keep({ id: mine.id, at: sub.endpoint });
    return mine;
  } catch (e) {
    await sub.unsubscribe().catch(() => false);
    throw e;
  }
}

/** Ends it here, or on another of this person's devices. */
export async function turnOff(id: string): Promise<void> {
  await call(`/api/push/${id}`, "DELETE");
  if (kept()?.id !== id) return;
  keep(null);
  await (await current())?.unsubscribe().catch(() => false);
}
export async function turnAllOff(): Promise<void> {
  await call("/api/push", "DELETE");
  keep(null);
  await (await current())?.unsubscribe().catch(() => false);
}

/** Before logging out, so that a shared phone does not go on showing somebody's alerts. Never holds the logout up for long. */
export async function quietHere(): Promise<void> {
  const me = kept();
  if (!me) return;
  await Promise.race([turnOff(me.id).catch(async () => { keep(null); await (await current())?.unsubscribe(); }).catch(() => {}), new Promise((done) => setTimeout(done, 3_000))]);
}
