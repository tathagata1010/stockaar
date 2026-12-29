import { APP_NAME } from "@/lib/constants";
// When to offer the app, and how it is added on each kind of phone. Only rules, so they can be tested.

export type Phone = { os: "ios" | "android" | null; /** The app whose built-in browser this is. Those cannot add a page to the home screen. */ inside: string | null };
export function phoneOf(ua: string, touches = 0): Phone {
  const os = /android/i.test(ua) ? "android" : /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && touches > 1) ? "ios" : null;
  const inside = /instagram/i.test(ua) ? "Instagram" : /fban|fbav|fb_iab/i.test(ua) ? "Facebook" : /linkedinapp/i.test(ua) ? "LinkedIn" : /twitter/i.test(ua) ? "X" : /; wv\)/i.test(ua) ? "another app" : null;
  return { os, inside: os ? inside : null };
}

/** What this browser remembers: how often the card was shown, when last, and whether the app is there already. */
export type Shown = { times: number; last: number; done: number; pages: number };
export const NONE: Shown = { times: 0, last: 0, done: 0, pages: 0 };
const DAY = 86_400_000;
/** Days of quiet after it was shown once, twice and so on. The last one repeats, so it is never more than weekly for long. */
export const GAPS = [1, 2, 4, 7];

/** Phones: at most once a day, then less often. Computers: only people who keep coming back, every two months. */
export function isDue(s: Shown, now: number, phone: boolean): boolean {
  if (s.done && now - s.done < 180 * DAY) return false;
  if (!phone) return s.pages > 6 && now - s.last > 60 * DAY;
  // A few hours less than a whole day, so that someone who looks every morning is not missed by minutes.
  return s.times === 0 || now - s.last > GAPS[Math.min(s.times, GAPS.length) - 1] * DAY - 5 * 3_600_000;
}
/** How long to let someone read first, in milliseconds. */
export const readFirst = (pagesThisVisit: number) => (pagesThisVisit >= 2 ? 5_000 : 14_000);
/** After something somebody was glad of, such as following a company. The offer may come then without the wait. */
export const GOOD = "stockaar:good";
/** Long enough for the note about it to be read and gone. */
export const AFTER_GOOD = 5_600;
export const goodMoment = (list = false) => window.dispatchEvent(new CustomEvent(GOOD, { detail: list }));
/** Places where nothing should come between a person and what they are doing. */
export const isBusyPlace = (path: string) => /^\/(auth|admin|account|read|research|onboarding|watch|play|dots|\d{4})(\/|$)/.test(path);

/** Which bar is on the screen, since each keeps its Share sign elsewhere. An iPhone on iOS 26 still says 18 as its system, so Safari's own number is read. */
export type Bar = "safari26" | "safari" | "ipad" | "chrome" | "other";
export function barOf(ua: string): Bar {
  if (/crios/i.test(ua)) return "chrome";
  if (/fxios|edgios|opt\/|ddg|brave/i.test(ua) || !/version\/\d/i.test(ua)) return "other";
  if (/ipad|macintosh/i.test(ua)) return "ipad";
  return Number(ua.match(/version\/(\d+)/i)![1]) >= 26 ? "safari26" : "safari";
}
/** The corner of the screen the first tap is in, for an arrow. Null where it differs too much to say. */
export const cornerOf = (bar: Bar) => ({ safari26: "right", safari: "middle", ipad: "top", chrome: "top", other: null } as const)[bar];

export type Step = { icon: "share" | "add" | "app" | "dots" | "out"; do: string; more: string };
export function stepsFor({ os, inside }: Phone, bar: Bar = "other"): Step[] {
  if (inside && os === "ios") return [
    { icon: "dots", do: "Tap ••• at the top", more: `This page is open inside ${inside}, which cannot add it.` },
    { icon: "out", do: "Choose Open in external browser", more: "Or copy the link and paste it in Safari." },
    { icon: "share", do: "There, tap Share, then Add to Home Screen", more: `${APP_NAME} then sits beside your other apps.` },
  ];
  if (os === "ios") return [
    bar === "safari26" ? { icon: "dots", do: "Tap •••, then Share", more: "At the bottom right. If you see the Share sign itself, tap that." }
      : bar === "safari" ? { icon: "share", do: "Tap Share", more: "In the middle of the bar at the bottom." }
        : bar === "chrome" || bar === "ipad" ? { icon: "share", do: "Tap Share", more: "At the top right, beside the address." }
          : { icon: "share", do: "Tap Share", more: "It is near the address. If you do not see it, tap ••• first." },
    { icon: "add", do: "Choose Add to Home Screen", more: "Scroll down the list. On some iPhones it is under View More." },
    { icon: "app", do: "Tap Add", more: `${APP_NAME} then sits beside your other apps.` },
  ];
  return [
    { icon: "dots", do: "Open the browser's menu", more: "The dots or lines beside the address." },
    { icon: "add", do: "Choose Install app or Add to Home screen", more: "The words differ between browsers." },
    { icon: "app", do: "Tap Install", more: `${APP_NAME} then sits beside your other apps.` },
  ];
}
/** Opens the same page in Chrome from inside another app on Android. */
export const chromeLink = (href: string) => { const u = new URL(href); return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.slice(0, -1)};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(href)};end`; };
