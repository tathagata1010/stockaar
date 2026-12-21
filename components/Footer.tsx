import Link from "next/link";
import { DISCOVER, TOOLS, type NavItem } from "@/components/nav-items";
import { Wordmark } from "./Wordmark";

const COMPANY: NavItem[] = [
  { href: "/about", label: "About" },
  { href: "/pricing", label: "Pricing" },
  { href: "/contact", label: "Contact" },
  { href: "/stocks", label: "All stocks A to Z" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/refund-policy", label: "Refunds" },
  { href: "/disclaimer", label: "Disclaimer" },
];
const MARKETS: NavItem[] = [{ href: "/scans", label: "Scans" }, { href: "/screener", label: "Screener" }, { href: "/news", label: "News" }, ...DISCOVER];

export function Footer() {
  return (
    <footer className="mt-16 border-t border-border">
      <div className="mx-auto max-w-[1280px] px-4 pb-24 pt-10 sm:px-6 lg:pb-10">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="col-span-2 lg:col-span-1">
            <Wordmark />
            <p className="mt-3 max-w-xs text-sm t-muted">Research tools for people who invest their own money in Indian stocks.</p>
          </div>
          <Column title="Markets" items={MARKETS} />
          <Column title="Tools" items={TOOLS} />
          <Column title="Stockaar" items={COMPANY} />
        </div>
        <p className="mt-10 max-w-3xl t-caption">
          For informational purposes only. Not investment advice. Stockaar is not registered with SEBI. Prices may be delayed by about 15 minutes. Past performance does not guarantee future results. © {new Date().getFullYear()} Stockaar.
        </p>
      </div>
    </footer>
  );
}

function Column({ title, items }: { title: string; items: NavItem[] }) {
  return (
    <nav aria-label={title}>
      <h2 className="t-label">{title}</h2>
      <ul className="mt-2">
        {items.map((i) => (
          <li key={i.href}><Link href={i.href} prefetch={false} className="block py-1 text-sm t-mid hover:text-fg hover:underline">{i.label}</Link></li>
        ))}
      </ul>
    </nav>
  );
}
