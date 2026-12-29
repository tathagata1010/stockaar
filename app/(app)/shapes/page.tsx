import { PageFooter } from "@/components/PageFooter";
import { ShapeFinder } from "@/components/shapes/ShapeFinder";
import { readShape, PERIODS, type Period } from "@/lib/shapes";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Draw a Chart, Find the Stocks: NSE Chart Pattern Search",
  description: "Draw any price shape, such as a cup or a breakout, and see the NSE stocks whose charts look most like it, with what usually happened after that shape. Free, no login.",
  alternates: { canonical: "/shapes" },
});

export default async function ShapesPage(props: { searchParams: Promise<{ d?: string; over?: string }> }) {
  const { d, over } = await props.searchParams;
  const period = PERIODS.some((p) => p.id === over) ? (over as Period) : "3m";
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Draw a chart, find the stocks</h1>
        <p className="mt-1.5 text-sm t-mid">Sketch how you want the price to have moved.<span className="max-sm:hidden"> We compare your line with every stock and show the closest, and what such charts did next.</span></p>
      </div>
      <ShapeFinder start={readShape(d ?? null)} startPeriod={period} />
      <PageFooter page="shapes" />
    </main>
  );
}
