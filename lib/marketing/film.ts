// Draws the daily short: 1080×1920, thirty frames a second, each frame drawn for its exact
// moment and handed to ffmpeg, so it is sharp and the captions follow the voice. The site
// scenes are the live site's own pages. Same look as the site: flat colour, green and red
// for direction only, no gradients or glow.
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { ensureReady, ffmpegBin, hasFfmpeg } from "./demo";
import type { ShortPlan } from "./short";
import { DISCLAIMER, shortDay } from "./text";
import { mixVoice, speak, type Word } from "./voice";

const FPS = 30;
const W = 1080;
const H = 1920;
/** Quiet between two lines, and the least time a picture needs to be understood. */
const GAP = 0.22;
const LEAST: Record<string, number> = { hook: 2.2, news: 2.6, line: 3.2, dots: 2.8, bars: 3.2, coins: 3, page: 3.4, end: 3 };

export type Film = { mp4: string | null; stills: string[]; seconds: number; voice: boolean };

export const font = (file: string) => `data:font/woff2;base64,${fs.readFileSync(path.join("app/fonts", file)).toString("base64")}`;

/** A tall picture of a page on the live site as a phone shows it. */
async function sitePicture(browser: Browser, url: string): Promise<string> {
  const page = await browser.newPage({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 2, locale: "en-IN", colorScheme: "light", isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page.waitForLoadState("load", { timeout: 30_000 }).catch(() => {});
    await ensureReady(page);
    // Walk down once so charts that draw when seen are drawn.
    for (let y = 0; y < 3200; y += 500) {
      await page.evaluate((to) => window.scrollTo(0, to), y);
      await page.waitForTimeout(220);
    }
    // The menu bar sticks to the bottom of the screen, which in a tall picture is the middle of the page.
    await page.evaluate(() => {
      for (const el of document.querySelectorAll<HTMLElement>("body *")) {
        const s = getComputedStyle(el);
        if (s.position === "fixed" && el.getBoundingClientRect().top > innerHeight / 2) el.style.visibility = "hidden";
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(700);
    const height = Math.min(2600, await page.evaluate(() => document.documentElement.scrollHeight));
    const png = await page.screenshot({ type: "jpeg", quality: 88, fullPage: true, clip: { x: 0, y: 0, width: 412, height } });
    return `data:image/jpeg;base64,${png.toString("base64")}`;
  } finally {
    await page.close();
  }
}

type Scene = ShortPlan["shots"][number] & { at: number; until: number; words: Word[]; image?: string };

function pageHtml(scenes: Scene[], date: string, site: string, hasSound: boolean): string {
  const data = JSON.stringify({ scenes, date: shortDay(date), site, disclaimer: DISCLAIMER, sound: hasSound }).replace(/</g, "\\u003c");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
@font-face{font-family:Ext;src:url(${font("plex-sans-ext.woff2")});font-weight:400 700}
@font-face{font-family:Deva;src:url(${font("plex-devanagari-600.woff2")});font-weight:600}
@font-face{font-family:Sans;src:url(${font("plex-sans.woff2")});font-weight:400 700}
*{box-sizing:border-box;margin:0}
body{width:${W}px;height:${H}px;overflow:hidden;font-family:Ext,Deva,Sans,sans-serif;color:#12161e;background:#f9f8f5;font-variant-numeric:tabular-nums}
.scene{position:absolute;inset:0;display:none}
.dark{background:#182642;color:#fff}
.brand{position:absolute;top:150px;left:80px;font-size:46px;font-weight:700;color:#182642;letter-spacing:-.5px}
.brand i{font-style:normal;color:#e08c00}
.dark .brand{color:#fff}
.pic{position:absolute;left:80px;right:80px;top:270px;height:870px;display:flex;flex-direction:column;justify-content:center}
.cap{position:absolute;left:80px;right:140px;top:1190px;font-size:66px;line-height:1.22;font-weight:700;letter-spacing:-1px}
.cap span{display:inline-block;margin-right:.26em;color:#a9aeb8;border-bottom:9px solid transparent}
.cap .on{color:#12161e}.cap .now{border-color:#e08c00}
.foot{position:absolute;left:80px;right:80px;top:1530px;font-size:27px;line-height:1.35;color:#5e6674}
.dark .foot{color:#b9c1d0}
.title{font-size:42px;font-weight:600;color:#3a4250;margin-bottom:26px}
.huge{font-weight:700;letter-spacing:-6px;line-height:1}
.hooktext{position:absolute;left:80px;right:110px;top:840px;font-size:112px;line-height:1.08;font-weight:700;letter-spacing:-3px}
.hooktext span{display:inline-block;margin-right:.24em;color:#7f8ba3}.hooktext .on{color:#fff}
.up{color:#087a48}.down{color:#c4262e}.dark .up{color:#6fd6a4}.dark .down{color:#ff9a93}
.card{background:#fff;border:2px solid #e5e3dc;border-radius:36px;padding:44px}
.outlet{display:flex;align-items:center;gap:26px;background:#fff;border:2px solid #e5e3dc;border-radius:26px;padding:26px 34px;font-size:46px;font-weight:600;margin-bottom:20px}
.outlet b{width:18px;height:18px;border-radius:50%;background:#2f62c4}
.row{display:flex;align-items:center;gap:22px;font-size:38px;font-weight:600;margin:13px 0}
.row .n{width:330px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.row .t{flex:1;height:54px;position:relative}.row .b{position:absolute;top:0;bottom:0;border-radius:10px}.row .v{width:150px;text-align:right}
.phone{position:absolute;left:220px;top:240px;width:640px;height:900px;border:14px solid #12161e;border-radius:64px;overflow:hidden;background:#fff}
.phone img{width:100%;display:block}
</style></head><body><script>const D=${data};
const E=(t,c,p,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!==undefined)e.innerHTML=h;if(p)p.appendChild(e);return e};
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;");
const clamp=x=>Math.max(0,Math.min(1,x)),out=x=>1-Math.pow(1-clamp(x),3),soft=x=>{x=clamp(x);return x*x*(3-2*x)};
const GREEN="#087a48",RED="#c4262e",tone=v=>v>=0?GREEN:RED,sign=v=>(v>0?"+":v<0?"\\u2212":"")+Math.abs(v).toFixed(1).replace(/\\.0$/,"")+"%";
const num=(v,d)=>v.toLocaleString("en-IN",{minimumFractionDigits:d,maximumFractionDigits:d});
const draw=[];
D.scenes.forEach((s,i)=>{
  const dark=s.show==="hook"||s.show==="end",el=E("div","scene"+(dark?" dark":""),document.body);
  E("div","brand",el,'stoc<i>\\u0915</i>aar');
  E("div","foot",el,esc(D.disclaimer)+"<br>"+(s.show==="page"?"Screen shown: "+esc(D.site):s.show==="end"&&D.sound?"The voice is computer-made. ":"")+(s.show==="page"||s.show==="end"?"":"Prices of "+esc(D.date)+", from the exchange"));
  const len=s.until-s.at;let step=()=>{};
  const lit=(spans,t)=>spans.forEach((x,k)=>{if(!x)return;const w=s.words[k],on=t>=w.start-.04;x.classList.toggle("on",on);x.classList.toggle("now",on&&t<(s.words[k+1]?s.words[k+1].start-.04:w.end+.15))});
  if(dark){
    const pic=E("div","pic",el);
    if(s.show==="hook"&&s.big){pic.style.cssText="top:330px;height:420px;justify-content:flex-end";
      const b=E("div","huge "+(s.big.tone||""),pic);b.style.fontSize=Math.min(280,1240/(num(s.big.value,s.big.digits)+s.big.unit).length)+"px";
      // The true figure from the first frame, which networks also use as the cover.
      b.textContent=(s.big.tone==="down"?"\\u2212":"+")+num(s.big.value,s.big.digits)+s.big.unit;b.style.transformOrigin="0 100%";step=t=>{b.style.transform="scale("+(.86+.14*out(t/.35))+")"};}
    const h=E("div","hooktext",el);if(s.show==="end")h.style.top="430px";
    const spans=s.words.map((w,k)=>k<(s.skip||0)?null:E("span","",h,esc(w.text)));const base=step;
    let after=null;if(s.show==="end"){after=E("div","",el);after.style.cssText="position:absolute;left:80px;right:80px;top:1130px;font-size:52px;font-weight:600;line-height:1.4";after.innerHTML="Look it up free, no login<br><span style='color:#ffc46b'>"+esc(D.site)+"</span>";}
    draw.push({s,el,f:t=>{base(t);lit(spans,t);if(after){after.style.opacity=out((t-.5)/.4)}}});return;
  }
  const pic=E("div","pic",el);
  if(s.show==="news"){
    const b=E("div","huge",pic);b.style.cssText="font-size:230px;color:#182642";const l=E("div","title",pic,"headlines about it in a day, from");l.style.margin="14px 0 40px";
    const list=s.outlets.slice(0,4).map(o=>E("div","outlet",pic,"<b></b>"+esc(o)));
    step=t=>{b.textContent=Math.round(s.count*out(t/.7));list.forEach((x,k)=>{const p=out((t-.35-k*.16)/.35);x.style.opacity=p;x.style.transform="translateX("+(1-p)*90+"px)"})};
  }else if(s.show==="line"){
    const c=E("div","card",pic);E("div","title",c,esc(s.title));const v=E("div","huge "+(s.pct>=0?"up":"down"),c);v.style.cssText="font-size:170px;margin-bottom:36px";
    const w=828,h=380,lo=Math.min(...s.points),hi=Math.max(...s.points),X=k=>k/(s.points.length-1)*(w-24)+4,Y=p=>h-14-(p-lo)/((hi-lo)||1)*(h-34),col=tone(s.pct);
    const box=E("div","",c,'<svg width="'+w+'" height="'+(h+58)+'" style="display:block;overflow:visible"><line x1="0" x2="'+w+'" y1="'+Y(s.points[0])+'" y2="'+Y(s.points[0])+'" stroke="#cbc8bf" stroke-width="3" stroke-dasharray="10 12"/><polyline fill="none" stroke="'+col+'" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/><circle r="15" fill="'+col+'"/><text x="0" y="'+(h+50)+'" font-size="32" fill="#5e6674">'+esc(s.from)+'</text><text x="'+w+'" y="'+(h+50)+'" font-size="32" fill="#5e6674" text-anchor="end">'+esc(s.to)+'</text></svg>');
    const pl=box.querySelector("polyline"),dot=box.querySelector("circle"),dur=Math.min(2.4,len*.6);
    step=t=>{const p=soft((t-.1)/dur),f=p*(s.points.length-1),k=Math.floor(f),pts=s.points.slice(0,k+1).map((q,j)=>X(j)+","+Y(q));let x=X(k),y=Y(s.points[k]);if(k<s.points.length-1){const r=f-k;x+=(X(k+1)-X(k))*r;y+=(Y(s.points[k+1])-y)*r;pts.push(x+","+y)}pl.setAttribute("points",pts.join(" "));dot.setAttribute("cx",x);dot.setAttribute("cy",y);v.textContent=sign(p>=1?s.pct:(s.points[k]/s.points[0]-1)*100);v.style.color=tone(p>=1?s.pct:s.points[k]/s.points[0]-1)};
  }else if(s.show==="dots"){
    const legend=E("div","title",pic,'<span class="up">'+s.up+' rose</span> &nbsp; <span class="down">'+s.down+' fell</span>');legend.style.fontSize="62px";legend.style.fontWeight=700;
    const g=E("div","",pic);g.style.cssText="display:grid;grid-template-columns:repeat(10,1fr);gap:18px";
    const ds=Array.from({length:100},(_,k)=>{const d=E("div","",g);d.style.cssText="height:58px;border-radius:14px;background:"+(k<s.up?GREEN:k<100-s.down?"#cbc8bf":RED);return d});
    step=t=>ds.forEach((d,k)=>{const p=out((t-k*.013)/.3);d.style.opacity=p;d.style.transform="scale("+(.4+.6*p)+")"});
  }else if(s.show==="bars"){
    E("div","title",pic,esc(s.title));const m=Math.max(...s.rows.map(r=>Math.abs(r.value)))||1,neg=s.rows.some(r=>r.value<0),pos=s.rows.some(r=>r.value>0),zero=neg&&pos?50:neg?100:0,span=neg&&pos?50:100;
    const bs=s.rows.map(r=>{const o=E("div","row",pic,'<div class="n">'+esc(r.name)+'</div><div class="t"><div class="b" style="background:'+tone(r.value)+'"></div></div><div class="v" style="color:'+tone(r.value)+'">'+sign(r.value)+"</div>");return [o,o.querySelector(".b"),r.value]});
    step=t=>bs.forEach(([o,b,v],k)=>{const p=out((t-.1-k*.12)/.5),w=Math.abs(v)/m*span*p;o.style.opacity=p;b.style.width=w+"%";b.style.left=(v>=0?zero:zero-w)+"%"});
  }else if(s.show==="coins"){
    E("div","title",pic,esc(s.title));const r=E("div","huge",pic);r.style.cssText="font-size:220px;color:#182642;margin-bottom:44px";
    const g=E("div","",pic),per=s.count>60?20:s.count>30?15:10,size=s.count>60?34:s.count>30?46:66;g.style.cssText="display:flex;flex-wrap:wrap;gap:12px;width:"+(per*(size+12))+"px";
    const cs=Array.from({length:s.count},()=>{const d=E("div","",g);d.style.cssText="width:"+size+"px;height:"+size+"px;border-radius:50%;background:#2f62c4;color:#fff;font-size:"+size*.55+"px;font-weight:700;display:flex;align-items:center;justify-content:center";d.textContent=size>40?"\\u20b9":"";return d});
    const one=E("div","",pic,"for");one.style.cssText="display:flex;align-items:center;gap:22px;font-size:48px;font-weight:600;color:#3a4250;margin-top:34px";one.innerHTML='for <span style="width:66px;height:66px;border-radius:50%;background:#e08c00;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:36px">\\u20b9</span> of yearly profit';
    step=t=>{const p=out((t-.1)/1.2);r.textContent="\\u20b9"+Math.max(1,Math.round(s.count*p));cs.forEach((c,k)=>{c.style.opacity=k<s.count*p?1:.08})};
  }else if(s.show==="page"){
    pic.remove();const ph=E("div","phone",el),im=E("img","",ph);im.src=s.image||"";
    step=t=>{const p=soft((t-.7)/Math.max(1,len-1.1)),max=Math.max(0,im.offsetHeight-ph.clientHeight);im.style.transform="translateY("+-Math.min(max,s.scroll)*p+"px)"};
  }
  // Captions: whole short sentences, and longer ones in even parts, so no word is left alone.
  const cap=E("div","cap",el),chunks=[],size=q=>q.reduce((a,j)=>a+s.words[j].text.length+1,0),said=[];let cur=[];
  s.words.forEach((w,k)=>{cur.push(k);if(/[.?!]$/.test(w.text)){said.push(cur);cur=[]}});if(cur.length)said.push(cur);
  for(let k=said.length-1;k>0;k--)if(size(said[k])<14&&size(said[k-1])+size(said[k])<56)said.splice(k-1,2,[...said[k-1],...said[k]]);
  for(const q of said){const parts=Math.ceil(size(q)/50),want=size(q)/parts;let part=[];q.forEach(j=>{const w=s.words[j].text.length;if(part.length&&size(part)+w/2>want){chunks.push(part);part=[]}part.push(j)});if(part.length)chunks.push(part)}
  const spans=s.words.map(w=>E("span","",cap,esc(w.text)));
  draw.push({s,el,f:t=>{step(t);let c=0;chunks.forEach((q,k)=>{if(t>=s.words[q[0]].start-.06)c=k});spans.forEach((x,k)=>x.style.display=chunks[c].includes(k)?"":"none");lit(spans,t);
    const inn=out(t/.28);(s.show==="page"?el.querySelector(".phone"):pic).style.opacity=inn;(s.show==="page"?el.querySelector(".phone"):pic).style.transform="translateY("+(1-inn)*46+"px) scale("+(1+.02*clamp(t/len))+")"}});
});
window.seek=t=>{let i=D.scenes.findIndex(s=>t<s.until);if(i<0)i=D.scenes.length-1;draw.forEach((d,k)=>{d.el.style.display=k===i?"block":"none"});draw[i].f(t-D.scenes[i].at)};
window.ready=Promise.all([document.fonts.ready,...["700 40px Sans","700 40px Ext","600 40px Deva"].map(f=>document.fonts.load(f,"A\\u20b9\\u0915")),...[...document.images].map(i=>i.decode().catch(()=>{}))]);
</script></body></html>`;
}

/** Makes the video. Without ffmpeg it saves one still from the middle of each shot instead. */
export async function makeShort(plan: ShortPlan, opts: { voice: string; baseUrl: string; outDir: string; name?: string; log?: (m: string) => void }): Promise<Film> {
  const log = opts.log ?? (() => {});
  const name = opts.name ?? "short";
  const tmp = path.join(opts.outDir, `.film-${name}`);
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  const spoken = speak(plan.shots.map((s) => s.say), { voice: opts.voice, dir: tmp, log });
  const scenes: Scene[] = [];
  let at = 0;
  for (const [i, shot] of plan.shots.entries()) {
    const long = Math.max(LEAST[shot.show] ?? 2, spoken[i].seconds + GAP);
    scenes.push({ ...shot, at, until: at + long, words: spoken[i].words });
    at += long;
  }
  const seconds = Math.round(at * 10) / 10;
  const site = opts.baseUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const browser = await chromium.launch();
  try {
    for (const s of scenes) if (s.show === "page") s.image = await sitePicture(browser, new URL(s.path, opts.baseUrl).toString());
    const wav = path.join(tmp, "voice.wav");
    const voice = mixVoice(scenes.map((s, i) => ({ wav: spoken[i].wav, at: s.at })), at, wav);
    const html = pageHtml(scenes, plan.date, site, voice);
    const open = async (): Promise<Page> => {
      const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
      await p.setContent(html);
      await p.evaluate(() => (window as unknown as { ready: Promise<unknown> }).ready);
      return p;
    };
    const shoot = async (p: Page, t: number) => {
      await p.evaluate((x) => (window as unknown as { seek: (t: number) => void }).seek(x), t);
      return p.screenshot({ type: "jpeg", quality: 92 });
    };

    const stills: string[] = [];
    const first = await open();
    for (const [i, s] of scenes.entries()) {
      const file = path.join(opts.outDir, `${name}-${i + 1}-${s.show}.jpg`);
      fs.writeFileSync(file, await shoot(first, s.at + (s.until - s.at) * 0.75));
      stills.push(file);
    }
    if (!hasFfmpeg()) {
      log("ffmpeg not found: saved stills only (the GitHub workflow has ffmpeg and makes the video)");
      return { mp4: null, stills, seconds, voice };
    }

    const mp4 = path.join(opts.outDir, `${name}.mp4`);
    // The frames are JPEG (full range); phones expect video range, or every colour turns harsher.
    const colour = ["-vf", "scale=in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"];
    const sound = voice ? ["-i", wav, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11,aresample=44100"] : ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo"];
    const ff = spawn(ffmpegBin(), ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", ...sound, "-map", "0:v", "-map", "1:a", "-t", String(at), "-c:v", "libx264", "-preset", "medium", "-crf", "19", ...colour, "-c:a", "aac", "-b:a", "160k", "-ac", "2", "-movflags", "+faststart", mp4], { stdio: ["pipe", "ignore", "pipe"] });
    let said = "";
    ff.stderr.on("data", (d) => (said += d));
    // ffmpeg stopping early is reported through its exit code below, not as a broken pipe.
    ff.stdin.on("error", () => {});
    const closed = once(ff, "close");
    const pages = [first, await open(), await open(), await open()];
    const frames = Math.round(at * FPS);
    for (let f = 0; f < frames && ff.exitCode === null; f += pages.length) {
      const batch = await Promise.all(pages.slice(0, Math.min(pages.length, frames - f)).map((p, k) => shoot(p, (f + k) / FPS)));
      for (const b of batch) if (!ff.stdin.write(b)) await Promise.race([once(ff.stdin, "drain"), closed]);
    }
    ff.stdin.end();
    const [code] = await closed;
    if (code !== 0) throw new Error(`ffmpeg: ${said.trim().split("\n").pop() ?? `exit ${code}`}`);
    return { mp4, stills, seconds, voice };
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
