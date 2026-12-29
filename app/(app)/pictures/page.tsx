import Link from "next/link";
import { PageFooter } from "@/components/PageFooter";
import { AnyStock } from "@/components/share/AnyStock";
import { Send } from "@/components/share/Send";
import { cardOf, sayOf } from "@/lib/cards";
import { fieldOf } from "@/lib/field-data";
import { getScanData } from "@/lib/scan-data";
import { cardUrl, preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Free Stock Market Pictures for WhatsApp Status, Channels and Websites",
  description: "Today's Indian stock market in ready-made pictures: one-year highs, market mood, the week, results and any NSE company. Post them on WhatsApp, Telegram or your own site. Free, no login.",
  alternates: { canonical: "/pictures" },
});

/** Pictures made fresh from the day's figures, for anyone with a group, a channel or a blog to fill. */
export default async function PicturesPage() {
  const data = await getScanData().catch(() => null), asks = (data && fieldOf(data)?.asks) || [];
  const paths = [...asks.slice(0, 2).map((a) => a.href), "/week", "/mood", "/results", "/tools/sip-calculator"];
  const cards = await Promise.all(paths.map(async (path) => ({ path, card: await cardOf(path) })));
  return (
    <main>
      <div className="page-head !mb-4">
        <h1 className="t-hero">Today&rsquo;s pictures</h1>
        <p className="mt-1 max-w-2xl text-sm t-mid">Made fresh from the latest prices.<span className="max-sm:hidden"> Post them in your group, your status, your channel or on your own site.</span> Free, and no login.</p>
      </div>
      <div className="mb-4 max-w-md"><AnyStock /></div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {cards.map(({ path, card }, i) => (
          <li key={path} className="card overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <Link href={path} prefetch={false} className="block"><img src={cardUrl(path)} alt={sayOf(card)} width={1200} height={630} loading={i < 2 ? "eager" : "lazy"} className="h-auto w-full border-b border-hairline" /></Link>
            <div className="flex items-center justify-between gap-3 px-4 py-2.5">
              <span className="min-w-0 truncate text-sm t-mid">{card.kicker}</span>
              <Send of={path} title={sayOf(card)} />
            </div>
          </li>
        ))}
      </ul>
      <section className="mt-6 grid gap-4 sm:grid-cols-3">
        {[["In a group or a channel", "Tap Share, then Send on WhatsApp. The words and the link go with it."], ["On your status", "Tap Share and pick “For your status”. The picture fills a phone screen."], ["On your website", "Tap Share, then “For your website”, and paste the code. The picture keeps itself up to date."]].map(([name, how]) => <div key={name}><h2 className="font-semibold">{name}</h2><p className="mt-1 text-sm leading-relaxed t-mid">{how}</p></div>)}
      </section>
      <p className="mt-4 text-sm leading-relaxed t-muted">Please post them as they are, with the date and the address on them. They show facts about the past, not what to buy or sell.</p>
      <PageFooter page="pictures" />
    </main>
  );
}
