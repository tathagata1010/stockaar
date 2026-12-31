import Link from "next/link";
import { AboutDots } from "@/components/AboutDots";
import { ArrowRight, BookOpen, ListChecks, Wallet } from "lucide-react";
import { Panel } from "@/components/ui/Panel";
import { StatTile } from "@/components/ui/Visuals";
import { getConcalls } from "@/lib/concalls";
import { APP_NAME, PLANS } from "@/lib/constants";
import { NSE_SYMBOLS } from "@/lib/nse-symbols";
import { SCANS } from "@/lib/scans";
import { preview } from "@/lib/seo";

export const revalidate = 3600;

export const metadata = preview({
  title: { absolute: `About ${APP_NAME}` },
  description: `${APP_NAME} is a free website for researching Indian stocks and mutual funds: plain words, fixed rules, and a source for every figure. Not a shop or a broker.`,
  alternates: { canonical: "/about" },
});

const POINTS = [
  { icon: BookOpen, tint: "var(--t-sky)", title: "What it is for", text: "Answering what you would ask before buying a share: what the company earns, what it owes, what management promised, who owns it, and what today's price already assumes." },
  { icon: ListChecks, tint: "var(--t-sea)", title: "How it works", text: "Fixed rules, the same for every company, with the rule shown. Where software shortens a filing, each line opens the words it came from. There are no tips and no price targets." },
  { icon: Wallet, tint: "var(--t-sun)", title: "Who pays for it", text: `Everything is free today. A paid plan of ₹${PLANS.pro_monthly.priceMonthly} a month will come later, for people who need more room. No ads, no broker commissions, no paid mentions.` },
];

/** The first questions about a name nobody has heard before. Search engines and assistants quote these words. */
const QUESTIONS = [
  [`What is ${APP_NAME}?`, `${APP_NAME} (bazaardots.app) is a website for researching Indian stocks and mutual funds. It opened in December 2026 and works in any browser, on a phone or a computer.`],
  ["Where does the name come from?", "A bazaar is a market, and here every company in the market is drawn as a dot. Follow the dots and you see what moves, and which companies are tied to each other."],
  ["Is it a shop, a broker or an adviser?", `None of them. There are no goods to order and no shares to trade here, ${APP_NAME} never asks for a bank or broker password, and it does not tell you what to buy.`],
  ["Do I need an account?", "No. Company pages, scans, funds and calculators are open to everybody. A free account keeps your watchlist on every device and sends price alerts by email."],
];

const SOURCES = [
  ["Prices during the day", "Yahoo Finance, about 15 minutes late"],
  ["Closing prices, traded volume, delivery and index values", "NSE's daily files"],
  ["Results, owners, dividends and announcements", "What each company files with NSE"],
  ["What management said", "Call transcripts and presentations filed by the company"],
  ["Raw material prices", "World futures prices from Yahoo Finance, in rupees"],
];

export default async function AboutPage() {
  const calls = Object.keys(await getConcalls().catch(() => ({}))).length;
  return (
    <main className="space-y-4">
      <div className="page-head">
        <h1 className="t-hero">About {APP_NAME}</h1>
        <p className="mt-2 max-w-3xl text-lg leading-relaxed">A research tool for people who invest their own money in Indian stocks. It puts a company&apos;s prices, results, calls, owners and announcements in one place, in plain words, and shows where the figures came from.</p>
      </div>

      <AboutDots companies={NSE_SYMBOLS.length} scans={SCANS.length} />

      <ul className="grid gap-4 md:grid-cols-3">
        {POINTS.map(({ icon: Icon, tint, title, text }) => (
          <li key={title} className="card p-5">
            <span aria-hidden className="icon-tile" style={{ "--tint": tint } as React.CSSProperties}><Icon className="h-5 w-5" /></span>
            <h2 className="mt-4 t-h2">{title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed t-mid">{text}</p>
          </li>
        ))}
      </ul>

      <ul className="grid gap-4 sm:grid-cols-3">
        <li><StatTile href="/stocks" value={NSE_SYMBOLS.length} label="companies covered" className="h-full" /></li>
        <li><StatTile href="/scans" value={SCANS.length} label="ready-made scans" className="h-full" /></li>
        {calls > 0 && <li><StatTile href="/concalls" value={calls} label="companies with their latest call in short" className="h-full" /></li>}
      </ul>

      <Panel title="In short">
        <dl className="-my-1 divide-y divide-hairline text-sm">
          {QUESTIONS.map(([ask, answer]) => <div key={ask} className="grid gap-x-8 gap-y-1 py-2.5 sm:grid-cols-2"><dt className="font-medium">{ask}</dt><dd className="t-mid">{answer}</dd></div>)}
        </dl>
      </Panel>

      <Panel title="Where the figures come from">
        <dl className="-my-1 divide-y divide-hairline text-sm">
          {SOURCES.map(([what, from]) => <div key={what} className="grid gap-x-8 py-2.5 sm:grid-cols-2"><dt className="font-medium">{what}</dt><dd className="t-mid">{from}</dd></div>)}
        </dl>
      </Panel>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-4">
        <p className="max-w-xl text-sm t-mid">Built and run by one person in India. Found a mistake, or miss something? <Link href="/contact" className="font-medium text-fg underline underline-offset-4">Write to us</Link>.</p>
        <Link href="/dashboard" className="btn-brand">Start with today&apos;s market <ArrowRight className="h-4 w-4" /></Link>
      </div>
    </main>
  );
}
