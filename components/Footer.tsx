import Link from "next/link";
import { MENU, type NavItem } from "@/components/nav-items";
import { Wordmark } from "./Wordmark";
import { APP_NAME, PROFILES } from "@/lib/constants";

const COMPANY: NavItem[] = [
  { href: "/about", label: "About" },
  { href: "/pricing", label: "Pricing" },
  { href: "/ideas", label: "Ideas and votes" },
  { href: "/contact", label: "Contact" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/refund-policy", label: "Refunds" },
  { href: "/disclaimer", label: "Disclaimer" },
];

export function Footer() {
  return (
    <footer className="mt-10 border-t border-border">
      {/* The same words on every page: without this Google shows them as a page's description. */}
      <div data-nosnippet className="mx-auto max-w-[1280px] px-4 pb-24 pt-8 sm:px-6 lg:pb-8">
        <div className="grid gap-x-10 gap-y-5 lg:grid-cols-[200px_minmax(0,1fr)]">
          <div>
            <Link href="/" className="inline-flex min-h-11 items-center lg:min-h-0"><Wordmark /></Link>
            <p className="mt-2 max-w-xs text-sm t-muted">Research tools for people who invest their own money in Indian stocks.</p>
          </div>
          <div className="space-y-1.5">
            {/* A phone has all of these in Explore, so there the list folds into one line. */}
            <div className="hidden space-y-1.5 lg:block">{MENU.map((g) => <Row key={g.id} title={g.name} items={g.items} />)}</div>
            <details className="border-y border-hairline lg:hidden"><summary className="cursor-pointer py-3 text-sm font-medium">Every tool, by name</summary><div className="pb-3">{MENU.map((g) => <Row key={g.id} title={g.name} items={g.items} />)}</div></details>
            <Row title={APP_NAME} items={COMPANY} />
            <Row title="Follow" items={PROFILES.map((p) => ({ href: p.href, label: p.name }))} />
          </div>
        </div>
        <p className="mt-6 t-caption">
          For informational purposes only. Not investment advice. {APP_NAME} is not registered with SEBI. Prices may be delayed by about 15 minutes. Past performance does not guarantee future results. © {new Date().getFullYear()} {APP_NAME}.
        </p>
      </div>
    </footer>
  );
}

const Links = ({ items }: { items: NavItem[] }) => (
  <ul className="flex flex-wrap gap-x-4">{items.map((i) => <li key={i.href}><Link href={i.href} prefetch={false} rel={i.href.startsWith("https:") ? "me noopener" : undefined} className="block py-1 text-sm t-mid hover:text-fg hover:underline max-lg:flex max-lg:min-h-11 max-lg:items-center">{i.label}</Link></li>)}</ul>
);

/** A group of links on a line or two. */
function Row({ title, items }: { title: string; items: NavItem[] }) {
  return <nav aria-label={title} className="lg:grid lg:grid-cols-[110px_minmax(0,1fr)]"><h2 className="py-1 text-sm font-medium max-lg:pt-3">{title}</h2><Links items={items} /></nav>;
}
