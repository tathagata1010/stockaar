"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BellRing, Monitor, Smartphone } from "lucide-react";
import { still } from "@/components/anim/canvas";
import { askToInstall } from "@/components/InstallCard";
import { Skeleton } from "@/components/Skeleton";
import { APP_NAME } from "@/lib/constants";
import { chromeLink } from "@/lib/install";
import { around, look, turnAllOff, turnOff, turnOn, type Mine } from "@/lib/push/browser";
import { canPush, type Around, type Can } from "@/lib/push/can";
import { alertNote } from "@/lib/push/words";

const EXAMPLE = alertNote({ id: "example", symbol: "TCS", kinds: ["price"], triggers: { price: { condition: "above", target: 4000 } }, snapshot: { price: 4012, changePct: 1.2 } });
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/**
 * Alerts as notifications, beside the email. `saved`: a first alert was set a moment ago, which is
 * when this matters most. Nothing is asked of the browser until the button is tapped.
 */
export function PhoneAlerts({ saved }: { saved: boolean }) {
  const [is, setIs] = useState<{ key: string | null; devices: Mine[]; here: string | null } | null>(null), [where, setWhere] = useState<Around | null>(null);
  const [busy, setBusy] = useState(false), [note, setNote] = useState(""), [lost, setLost] = useState(false), box = useRef<HTMLElement>(null);

  useEffect(() => {
    let live = true;
    look().then((now) => { if (live) { setWhere(around()); setIs(now); } }, () => { if (live) setLost(true); });
    // Somebody who was sent to the settings comes back with a different answer.
    const again = () => { if (document.visibilityState === "visible") setWhere((w) => w && around()); };
    document.addEventListener("visibilitychange", again);
    return () => { live = false; document.removeEventListener("visibilitychange", again); };
  }, []);
  useEffect(() => { if (saved) box.current?.scrollIntoView({ block: "nearest", behavior: still() ? "instant" : "smooth" }); }, [saved]);

  const run = useCallback(async (what: () => Promise<void>) => {
    setBusy(true); setNote("");
    try { await what(); } catch (e) { setNote((e as Error).name === "TimeoutError" ? "No answer. Check your connection and try again." : (e as Error).message); }
    setWhere(around()); setBusy(false);
  }, []);

  if (lost || (is && !is.key)) return null;
  if (!is || !where) return <Skeleton className="mt-4 h-56" />;

  const { devices, here } = is, can = canPush(where), it = where.phone.os ? "phone" : "computer";
  const on = () => run(async () => {
    const mine = await turnOn(is.key!);
    if (mine) setIs({ ...is, devices: [...devices.filter((d) => d.id !== mine.id), mine], here: mine.id });
    else if (Notification.permission === "default") setNote("Nothing has changed. Tap again whenever you want them.");
  });
  const off = (id: string) => run(async () => { await turnOff(id); setIs({ ...is, devices: devices.filter((d) => d.id !== id), here: here === id ? null : here }); });
  const say = here ? { title: saved ? `Alert saved. It will reach this ${it} too` : `Notifications are on for this ${it}`, text: "When an alert goes off you get an email and a notification. One tap on it opens the company." } : words(can, where, it, saved);

  return (
    <section id="phone" ref={box} className="card mt-4 scroll-mb-32 scroll-mt-16 p-4 sm:p-5" style={{ ["--tint" as string]: "var(--t-clay)" }}>
      <div className={!here && can === "ask" ? "grid items-center gap-4 sm:grid-cols-[1.2fr_1fr] sm:gap-6" : undefined}>
        <div className="flex items-start gap-3">
          <span aria-hidden className="icon-tile shrink-0"><BellRing className="h-5 w-5" /></span>
          <div aria-live="polite" className="min-w-0">
            <h2 className="t-h3">{say.title}</h2>
            <p className="mt-1 max-w-2xl text-sm t-mid">{say.text}</p>
          </div>
        </div>
        {!here && can === "ask" && <Example />}
      </div>

      {!here && can === "ask" && <button type="button" onClick={on} disabled={busy} className="btn-brand mt-4 !min-h-12 w-full disabled:opacity-50 sm:w-auto">{busy ? "One moment…" : `Notify me on this ${it}`}</button>}
      {!here && can === "home" && <button type="button" onClick={askToInstall} className="btn-brand mt-4 !min-h-12 w-full sm:w-auto">Show me how to add it</button>}
      {!here && can === "elsewhere" && <a href={chromeLink(window.location.href)} className="btn-brand mt-4 !min-h-12 w-full sm:w-auto">Open in Chrome</a>}
      {note && <p role="alert" className="mt-3 text-sm">{note}</p>}

      {devices.length > 0 && (
        <div className="mt-4 border-t border-hairline pt-2">
          <h3 className="pt-2 text-sm font-semibold">{here && devices.length === 1 ? "Where they arrive" : here ? "Everywhere they arrive" : "On your other devices"}</h3>
          <ul className="divide-y divide-hairline">
            {devices.map((d) => {
              const Icon = /windows|mac|linux|chromebook/i.test(d.name) ? Monitor : Smartphone;
              return (
                <li key={d.id} className="flex items-center gap-3 py-2">
                  <Icon aria-hidden className="h-5 w-5 shrink-0 t-muted" />
                  <div className="min-w-0 flex-1 text-sm"><p className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="font-medium">{d.name}</span>{d.id === here && <span className="chip">This one</span>}</p><p className="text-xs t-muted">Since {day(d.created_at)}</p></div>
                  <button type="button" onClick={() => off(d.id)} disabled={busy} aria-label={`Turn off on ${d.name}${d.id === here ? ", this one" : ""}`} className="btn-ghost !min-h-11 shrink-0 disabled:opacity-50">Turn off</button>
                </li>
              );
            })}
          </ul>
          {devices.length > 1 && <button type="button" onClick={() => run(async () => { await turnAllOff(); setIs({ ...is, devices: [], here: null }); })} disabled={busy} className="btn-ghost mt-2 !min-h-11 w-full disabled:opacity-50 sm:w-auto">Turn off everywhere</button>}
          <p className="mt-2 t-caption">Your alerts go on coming by email. Logging out of a device turns its notifications off too.</p>
        </div>
      )}
    </section>
  );
}

function words(can: Can, { phone, installed }: Around, it: string, saved: boolean): { title: string; text: string } {
  const done = saved ? "Alert saved. " : "", email = "Until then your alerts come by email.";
  if (can === "ask") return { title: saved ? `Alert saved. Should it reach this ${it} too?` : `Get your alerts on this ${it} too`, text: "A notification when an alert goes off, beside the email. One tap opens the company. It is free, and only your alerts are sent this way." };
  if (can === "home") return { title: `${done}For notifications, add the site to your home screen first`, text: `On an iPhone or iPad, Apple allows them only for sites opened from the home screen. Add ${APP_NAME}, open it there, log in, and come back to this page. ${email}` };
  if (can === "blocked") return {
    title: `${done}Notifications are blocked here`,
    text: phone.os === "ios" ? `To allow them, open Settings, then Notifications, then ${APP_NAME}. ${email}`
      : phone.os ? `To allow them, ${installed ? "hold the icon on your home screen, then tap App info and Notifications" : "tap the sign beside the address at the top, then Permissions"}. ${email}`
        : `To allow them, click the sign beside the address at the top. ${email}`,
  };
  if (can === "elsewhere") return { title: `${done}Open this page in your browser for notifications`, text: `It is open inside ${phone.inside}, which cannot show them. ${email}` };
  return { title: `${done}This ${can === "old" ? "device" : "browser"} cannot show notifications`, text: can === "old" ? "They need iOS 16.4 or later. Your alerts come by email." : "Your alerts come by email. Chrome, Edge, Firefox and Samsung Internet can show them." };
}

/** What will arrive, as a phone draws it. */
function Example() {
  return (
    <figure>
      <div className="toast-in flex items-start gap-3 rounded-2xl border border-border-strong bg-bg p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon-192.png" alt="" width={36} height={36} className="h-9 w-9 shrink-0 rounded-lg" />
        <div className="min-w-0 text-sm leading-snug"><p className="font-semibold">{EXAMPLE.title}</p><p className="mt-0.5 t-mid">{EXAMPLE.body}</p></div>
      </div>
      <figcaption className="mt-1.5 text-center text-xs t-muted">An example, with made-up prices</figcaption>
    </figure>
  );
}
