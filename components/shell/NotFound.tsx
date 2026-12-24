import Link from "next/link";

/** What a missing page says. The page around it brings the header. */
export function NotFoundBody() {
  return (
    <>
      <h1 className="t-hero">We could not find that page</h1>
      <p className="mt-2 max-w-md text-sm t-mid">The address may be mistyped, or the company may not be one of the stocks covered here. Search above, or start from one of these.</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link href="/stocks" className="btn-brand">All stocks</Link>
        <Link href="/scans" className="btn-ghost">Scans</Link>
        <Link href="/dashboard" className="btn-ghost">Market today</Link>
      </div>
    </>
  );
}
