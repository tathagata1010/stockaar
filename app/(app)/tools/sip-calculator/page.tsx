import { CalcPage } from "@/components/calculators/CalcPage";
import { calcOf } from "@/lib/calc";

export const metadata = {
  title: "SIP Calculator with Step-Up and Lumpsum",
  description: "Work out what a monthly SIP could grow to, with a yearly step-up and a one-time amount. Free, no login.",
  alternates: { canonical: "/tools/sip-calculator" },
};
export default function SipCalculatorPage() { return <CalcPage calc={calcOf("sip")!} />; }
