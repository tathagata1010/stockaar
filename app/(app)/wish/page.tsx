import { redirect } from "next/navigation";
import { Wish } from "@/components/newyear/Wish";
import { PageFooter } from "@/components/PageFooter";
import { getYearTurn } from "@/lib/new-year-data";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Happy New Year: Send a Wish Made of Dots",
  description: "A New Year wish that lights up when it is opened: one dot for every market day of the new year. Put your name on it and send it on WhatsApp. Free, no login.",
  alternates: { canonical: "/wish" },
});

/** A wish sent on 1 January may be opened weeks later, so it stays until the end of the month. */
export default async function WishPage() {
  const turn = await getYearTurn(31);
  if (!turn) redirect("/dashboard");
  return (
    <main>
      <Wish turn={turn} />
      <PageFooter page="year" />
    </main>
  );
}
