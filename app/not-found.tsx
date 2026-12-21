import Link from "next/link";
import { SiteHeader } from "@/components/shell/SiteHeader";

export const metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6">
        <h1 className="t-hero">We could not find that page</h1>
        <p className="mt-2 max-w-md text-sm t-mid">The address may be mistyped, or the company may not be one of the stocks covered here. Search above, or start from one of these.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/stocks" className="btn-brand">All stocks</Link>
          <Link href="/scans" className="btn-ghost">Scans</Link>
          <Link href="/dashboard" className="btn-ghost">Market today</Link>
        </div>
      </main>
    </>
  );
}
