import { preload } from "react-dom";
import { ConnectDots } from "@/components/dots/ConnectDots";
import { PageFooter } from "@/components/PageFooter";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";
import { preview } from "@/lib/seo";

type Props = { searchParams: Promise<{ s?: string; to?: string; d?: string }> };
const known = (v: unknown) => (typeof v === "string" ? SYMBOL_META_BY_SYMBOL[v.toUpperCase()] : undefined);

export async function generateMetadata(props: Props) {
  const q = await props.searchParams, a = known(q.s), b = known(q.to);
  return preview({
    title: a && b ? `How ${a.name} Is Connected to ${b.name}` : a ? `What Connects ${a.name} to Other Companies` : "Connect the Dots: How Indian Companies Are Linked",
    description: "See what ties one NSE company to another: the same group, the same owner, the same theme or the same work. A new pair to connect every day. Free, no login.",
    alternates: { canonical: "/dots" },
  });
}

export default async function DotsPage(props: Props) {
  const q = await props.searchParams;
  preload("/api/web", { as: "fetch", crossOrigin: "anonymous" });
  return (
    <main>
      <div className="page-head !mb-4">
        <h1 className="t-hero">Connect the dots</h1>
        <p className="mt-1 text-sm t-mid">Find what ties any two companies together.<span className="max-sm:hidden"> Owners, business groups, themes and trades.</span></p>
      </div>
      <ConnectDots day={typeof q.d === "string" ? q.d : undefined} start={known(q.s)?.symbol} other={known(q.to)?.symbol} />
      <p className="mt-4 text-xs t-muted">Owners come from the shareholding companies file with the exchange, which names holders of 1% or more. Groups and themes are our own lists. A link is a fact on file, not a reason to buy or sell.</p>
      <PageFooter page="dots" />
    </main>
  );
}
