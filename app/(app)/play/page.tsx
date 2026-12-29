import { preload } from "react-dom";
import { PageFooter } from "@/components/PageFooter";
import { Riddle } from "@/components/play/Riddle";
import { Preparing } from "@/components/scans/Preparing";
import { indianDay, isRiddleDay } from "@/lib/riddle";
import { getPool } from "@/lib/riddle-data";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Guess the Company: A Daily Stock Market Game for India",
  description: "One of India's hundred largest companies a day, hidden behind its own figures. Six clues, six guesses, two minutes. Free, no login.",
  alternates: { canonical: "/play" },
});

export default async function PlayPage(props: { searchParams: Promise<{ d?: string }> }) {
  const { d } = await props.searchParams, day = typeof d === "string" && isRiddleDay(d) ? d : indianDay(), pool = await getPool();
  preload(`/api/riddle?d=${day}`, { as: "fetch", crossOrigin: "anonymous" });
  return (
    <main>
      <div className="page-head !mb-4">
        <h1 className="t-hero">Guess the company</h1>
        <p className="mt-1 text-sm t-mid">One a day, hidden behind its own figures. Each wrong guess opens another clue.</p>
      </div>
      {pool.length < 50 ? <Preparing what="clues" /> : <Riddle pool={[...pool].sort((a, b) => a.n.localeCompare(b.n))} first={day} />}
      <p className="mt-4 text-xs t-muted">Drawn from the companies in the Nifty 100. What you play stays in this browser. A game about facts, not advice.</p>
      <PageFooter page="play" />
    </main>
  );
}
