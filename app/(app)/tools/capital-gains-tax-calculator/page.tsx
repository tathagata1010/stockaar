import { CalcPage } from "@/components/calculators/CalcPage";
import { calcOf } from "@/lib/calc";
import { preview } from "@/lib/seo";

export const metadata = preview({
  title: "Capital Gains Tax Calculator for Shares (STCG and LTCG)",
  description: "Estimate short-term (20%) and long-term (12.5%) capital gains tax on listed Indian shares, with the ₹1.25 lakh exemption and cess.",
  alternates: { canonical: "/tools/capital-gains-tax-calculator" },
});
export default function CapitalGainsCalculatorPage() { return <CalcPage calc={calcOf("capital-gains-tax")!} />; }
