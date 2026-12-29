import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import { IdeaList } from "@/components/community/IdeaList";
import { Tell } from "@/components/community/Tell";
import { Panel } from "@/components/ui/Panel";
import { APP_NAME, COMMUNITY_URL } from "@/lib/constants";
import { DONE, IDEAS } from "@/lib/ideas";
import { ideaVotes } from "@/lib/ideas-store";
import { preview } from "@/lib/seo";

export const revalidate = 300;

export const metadata = preview({
  title: "What should we build next?",
  description: `Vote on what comes next at ${APP_NAME}, or say what is missing. One person builds it and reads every message.`,
  alternates: { canonical: "/ideas" },
});

export default async function IdeasPage() {
  const votes = await ideaVotes();
  return (
    <main className="space-y-4">
      <div className="page-head">
        <h1 className="t-hero">What should we build next?</h1>
        <p className="mt-2 max-w-3xl text-lg leading-relaxed">One person builds {APP_NAME} and reads every message. Vote for what you would use, or <a href="#tell" className="font-medium underline underline-offset-4">say what is missing</a>.</p>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section aria-label="Ideas to vote on"><IdeaList ideas={IDEAS} votes={votes} /></section>
        <div className="space-y-4 lg:sticky lg:top-20">
          <section id="tell" className="card scroll-mt-24 p-5"><Tell label="Something else missing, or wrong?" hint="What were you trying to find out?" /></section>
          {COMMUNITY_URL && (
            <a href={COMMUNITY_URL} rel="noopener" className="card flex items-center gap-4 p-5">
              <span aria-hidden className="icon-tile" style={{ "--tint": "var(--t-sea)" } as React.CSSProperties}><MessageCircle className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1"><span className="block t-h3">Follow along</span><span className="mt-0.5 block text-sm t-mid">What changed, and the week in numbers. No tips, ever.</span></span>
              <ArrowRight aria-hidden className="h-4 w-4 shrink-0" />
            </a>
          )}
          <Panel title="Asked for, and done">
            <ul className="-my-1 divide-y divide-hairline text-sm">
              {DONE.map((d) => <li key={d.asked} className="py-2.5"><p className="font-medium">“{d.asked}”</p><p className="mt-0.5 t-mid">{d.did} <span className="t-muted">{d.when}</span></p></li>)}
            </ul>
          </Panel>
        </div>
      </div>
      <p className="pt-2 text-sm t-mid">New here? <Link href="/dashboard" className="font-medium text-fg underline underline-offset-4">See today&apos;s market</Link> first, then come back and tell us what you missed.</p>
    </main>
  );
}
