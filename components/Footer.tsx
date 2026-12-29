import Link from "next/link";
import { MENU, type NavItem } from "@/components/nav-items";
import { Wordmark } from "./Wordmark";
import { APP_NAME } from "@/lib/constants";

const COMPANY: NavItem[] = [
  { href: "/about", label: "About" },
  { href: "/pricing", label: "Pricing" },
  { href: "/ideas", label: "Ideas and votes" },
  { href: "/contact", label: "Contact" },
  { href: "/stocks", label: "All stocks A to Z" },
  { href: "/pictures", label: "Pictures to post" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/refund-policy", label: "Refunds" },
  { href: "/disclaimer", label: "Disclaimer" },
];
const [MARKET, COMPANIES, FUNDS, TOOLS] = MENU;
const FIND: NavItem[] = [{ href: "/scans", label: "Scans" }, { href: "/screener", label: "Screener" }];

export function Footer() {
  return (
    <footer className="mt-10 border-t border-border">
      <div className="mx-auto max-w-[1280px] px-4 pb-24 pt-8 sm:px-6 lg:pb-8">
        <div className="grid gap-x-10 gap-y-5 lg:grid-cols-[200px_minmax(0,1fr)]">
          <div>
            <Wordmark />
            <p className="mt-2 max-w-xs text-sm t-muted">Research tools for people who invest their own money in Indian stocks.</p>
          </div>
          <div className="space-y-1.5">
            <Row title={MARKET.title} items={MARKET.items} />
            <Row title={COMPANIES.title} items={[...FIND, ...COMPANIES.items]} />
            <Row title={FUNDS.title} items={FUNDS.items} />
            <Row title={TOOLS.title} items={TOOLS.items} />
            <Row title={APP_NAME} items={COMPANY} open />
          </div>
        </div>
        <p className="mt-6 t-caption">
          For informational purposes only. Not investment advice. {APP_NAME} is not registered with SEBI. Prices may be delayed by about 15 minutes. Past performance does not guarantee future results. © {new Date().getFullYear()} {APP_NAME}.
        </p>
      </div>
    </footer>
  );
}

/** A group of links on a line or two. On a phone it folds, so the footer is not a page of its own. */
function Row({ title, items, open }: { title: string; items: NavItem[]; open?: boolean }) {
  const links = <ul className="flex flex-wrap gap-x-4">{items.map((i) => <li key={i.href}><Link href={i.href} prefetch={false} className="block py-1 text-sm t-mid hover:text-fg hover:underline max-lg:py-1.5">{i.label}</Link></li>)}</ul>;
  return (
    <nav aria-label={title}>
      <div className="hidden grid-cols-[110px_minmax(0,1fr)] lg:grid"><h2 className="py-1 text-sm font-medium">{title}</h2>{links}</div>
      <details open={open} className="border-b border-hairline pb-1.5 lg:hidden"><summary className="cursor-pointer py-1.5 text-sm font-medium">{title}</summary>{links}</details>
    </nav>
  );
}
