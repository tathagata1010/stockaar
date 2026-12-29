"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Image as Picture, MessageCircle, X } from "lucide-react";
import { APPS, cardCode, sentLink, type Place } from "@/lib/came";
import { APP_NAME } from "@/lib/constants";
import { useSwipe } from "@/lib/hooks/useSwipe";
import { cardUrl } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { count } from "./count";

const SHAPES = [{ id: "square", name: "For a chat", w: 1080, h: 1080 }, { id: "tall", name: "For your status", w: 1080, h: 1920 }] as const;
type Shape = (typeof SHAPES)[number]["id"];
/** Drawn, and ready to hand over: a phone lets a page share a file only straight after a tap. */
type Drawn = { src: string; file: File } | "failed";

/** What will be sent, seen first, and WhatsApp one tap away. */
export default function Sheet({ path, title, text, onClose }: { path: string; title: string; text?: string; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), shut = () => box.current?.close(), swipe = useSwipe((way) => { if (way === "down") shut(); });
  const [shape, setShape] = useState<Shape>("square"), [drawn, setDrawn] = useState<Partial<Record<Shape, Drawn>>>({}), [say, setSay] = useState(text ?? title), [did, setDid] = useState<string | null>(null), [site, setSite] = useState(false);
  const origin = window.location.origin, kind = path.split(/[/?]/)[1] || "home", here = drawn[shape], ready = here && here !== "failed" ? here : null, size = SHAPES.find((s) => s.id === shape)!;
  // A computer can do this too, but there a saved picture is what people expect.
  const files = !!ready && matchMedia("(pointer: coarse)").matches && !!navigator.canShare?.({ files: [ready.file] }), link = (via: Place) => sentLink(origin, path, via), sent = (via: Place) => count("sent", { via, page: kind });

  useEffect(() => { const d = box.current; if (d && !d.open) d.showModal(); }, []);
  useEffect(() => {
    if (text) return;
    let live = true;
    fetch(cardUrl(path, "words")).then((r) => r.json()).then((r) => { if (live && r?.data?.say) setSay(r.data.say); }).catch(() => {});
    return () => { live = false; };
  }, [path, text]);
  useEffect(() => {
    if (drawn[shape]) return;
    let live = true;
    const put = (d: Drawn) => { if (live) setDrawn((all) => ({ ...all, [shape]: d })); };
    fetch(cardUrl(path, shape)).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status))))).then((b) => put({ src: URL.createObjectURL(b), file: new File([b], `${APP_NAME.toLowerCase()}-${kind}.png`, { type: "image/png" }) })).catch(() => put("failed"));
    return () => { live = false; };
  }, [path, shape, kind, drawn]);

  const done = (what: string) => { setDid(what); setTimeout(() => setDid(null), 1800); };
  const copy = async (what: string, words: string) => { try { await navigator.clipboard.writeText(words); done(what); } catch { window.prompt("Copy this", words); } };
  const picture = async () => {
    if (!ready) return;
    sent("picture");
    // Closing the phone's own list is a choice, not a failure, so nothing follows it.
    if (files) { await navigator.share({ files: [ready.file], text: `${say}\n${link("picture")}` }).catch(() => {}); return; }
    const a = document.createElement("a");
    a.href = ready.src; a.download = ready.file.name; a.click();
    done("picture");
  };
  const status = shape === "tall", big = "btn-brand mt-3 !min-h-12 w-full !text-base disabled:opacity-50", PictureIcon = did === "picture" ? Check : files ? Picture : Download;
  const whatsapp = { href: APPS.whatsapp(say, link("whatsapp")), target: "_blank", rel: "noopener noreferrer", onClick: () => sent("whatsapp") };
  const quiet = "inline-flex min-h-10 items-center px-2 text-sm t-mid underline decoration-border-strong underline-offset-4 hover:text-fg", code = cardCode(origin, path, `${title}, from ${APP_NAME}`);

  return (
    <dialog ref={box} aria-label="Share" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) shut(); }} {...swipe}
      className="sheet-in m-0 mt-auto max-h-[94dvh] w-full max-w-none overflow-y-auto rounded-t-2xl bg-card p-0 text-left text-base font-normal text-fg backdrop:bg-black/50 sm:m-auto sm:max-w-[420px] sm:rounded-2xl">
      <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div role="group" aria-label="Picture" className="seg">{SHAPES.map((s) => <button key={s.id} type="button" aria-pressed={shape === s.id} onClick={() => setShape(s.id)}>{s.name}</button>)}</div>
          <button type="button" onClick={shut} aria-label="Close" className="-mr-2 rounded-full p-2.5 t-muted hover:text-fg"><X className="h-5 w-5" /></button>
        </div>
        {/* One height for both, so the buttons stay under the thumb. */}
        <div className="mt-3 flex h-[min(40dvh,300px)] items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {ready ? <img key={shape} src={ready.src} alt={say} width={size.w} height={size.h} className="arrive h-full w-auto rounded-lg border border-border" />
            : here === "failed" ? <p className="max-w-60 text-center text-sm t-muted">The picture did not load. The link can still be sent.</p>
            : <span aria-hidden className={cn("h-full rounded-lg shimmer", shape === "square" ? "aspect-square" : "aspect-[9/16]")} />}
        </div>
        <p className="mt-3 line-clamp-3 min-h-[2.9rem] whitespace-pre-line text-sm leading-relaxed">{say}</p>
        {/* A status takes a picture, a chat takes words and a link: whichever was chosen is the large button. */}
        {status ? <button type="button" disabled={!ready} onClick={() => void picture()} className={big}><PictureIcon aria-hidden className="h-5 w-5" /> {did === "picture" ? "Saved" : files ? "Post the picture" : "Save the picture"}</button> : <a {...whatsapp} className={big}><MessageCircle aria-hidden className="h-5 w-5" /> Send on WhatsApp</a>}
        <div className="mt-2 grid grid-cols-2 gap-2">
          {status ? <a {...whatsapp} className="btn-ghost !min-h-11"><MessageCircle aria-hidden className="h-4 w-4" /> Send link</a> : <button type="button" disabled={!ready} onClick={() => void picture()} className="btn-ghost !min-h-11 disabled:opacity-50"><PictureIcon aria-hidden className="h-4 w-4" /> {did === "picture" ? "Saved" : files ? "Send picture" : "Save picture"}</button>}
          <button type="button" onClick={() => { sent("link"); void copy("link", link("link")); }} className="btn-ghost !min-h-11">{did === "link" ? <Check aria-hidden className="h-4 w-4" /> : <Copy aria-hidden className="h-4 w-4" />} {did === "link" ? "Copied" : "Copy link"}</button>
        </div>
        <div className="mt-1 flex flex-wrap justify-center gap-x-2">
          <a href={APPS.telegram(say, link("telegram"))} target="_blank" rel="noopener noreferrer" onClick={() => sent("telegram")} className={quiet}>Telegram</a>
          <a href={APPS.x(say, link("x"))} target="_blank" rel="noopener noreferrer" onClick={() => sent("x")} className={quiet}>X</a>
          <button type="button" aria-expanded={site} onClick={() => setSite(!site)} className={quiet}>For your website</button>
        </div>
        {site && (
          <div className="arrive mt-1 rounded-lg bg-bg-2 p-3">
            <p className="text-sm t-mid">Paste this into a page or a blog post. The picture keeps itself up to date, free.</p>
            <code className="mt-2 block max-h-20 overflow-y-auto break-all text-xs">{code}</code>
            <button type="button" onClick={() => { sent("card"); void copy("card", code); }} className="btn-ghost mt-2 w-full">{did === "card" ? "Copied" : "Copy the code"}</button>
          </div>
        )}
        <p aria-live="polite" className="sr-only">{did ? (did === "picture" ? "Picture saved" : "Copied") : ""}</p>
      </div>
    </dialog>
  );
}
