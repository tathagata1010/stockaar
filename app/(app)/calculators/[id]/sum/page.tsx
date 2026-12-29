import { notFound } from "next/navigation";
import { calcMeta, CalcPage } from "@/components/calculators/CalcPage";
import { calcOf } from "@/lib/calc";
import { answer, fromQuery, toQuery } from "@/lib/calc/run";
import { preview } from "@/lib/seo";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * A sum somebody sent. The calculator keeps its figures after the # of its own address, which a
 * chat never sees, so a link that should show the answer comes here. Search engines are pointed
 * to the calculator itself.
 */
export async function generateMetadata({ params, searchParams }: Props) {
  const c = calcOf((await params).id);
  if (!c) return {};
  const typed = new URLSearchParams(Object.entries(await searchParams).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : []))), v = fromQuery(c, typed), a = answer(c, v), q = toQuery(c, v), page = calcMeta(c);
  return "error" in a || !q ? page : preview({ title: `${c.name}: ${a.says.replace(/\.$/, "")}`, description: page.description, alternates: page.alternates, robots: { index: false, follow: true } }, `/calculators/${c.id}/sum?${q}`);
}
export default async function Page({ params }: Props) {
  const c = calcOf((await params).id);
  return c ? <CalcPage calc={c} /> : notFound();
}
