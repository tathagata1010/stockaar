import { notFound } from "next/navigation";
import { calcMeta, CalcPage } from "@/components/calculators/CalcPage";
import { calcOf, CALCS } from "@/lib/calc";

export const dynamicParams = false;
export const generateStaticParams = () => CALCS.filter((c) => !c.href).map((c) => ({ id: c.id }));
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) { const c = calcOf((await params).id); return c ? calcMeta(c) : {}; }
export default async function Page({ params }: Props) {
  const c = calcOf((await params).id);
  return c ? <CalcPage calc={c} /> : notFound();
}
