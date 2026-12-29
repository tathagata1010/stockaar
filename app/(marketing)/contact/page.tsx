import { Mail, MessageSquareWarning, ShieldCheck } from "lucide-react";
import { APP_NAME, CONTACT_EMAIL, GRIEVANCE_OFFICER } from "@/lib/constants";
import { preview } from "@/lib/seo";

export const revalidate = 86400;

export const metadata = preview({
  title: "Contact",
  description: `Contact ${APP_NAME} for support, privacy requests and grievances.`,
  alternates: { canonical: "/contact" },
});


const REASONS: { icon: typeof Mail; tint: string; title: string; text: string; subject?: string; href?: string }[] = [
  { icon: Mail, tint: "var(--t-sky)", title: "A question or an idea", text: "Something you could not find, or a feature you miss. Write it here, or vote for what comes next.", href: "/ideas" },
  { icon: MessageSquareWarning, tint: "var(--t-clay)", title: "A wrong figure", text: "Name the company and the figure, and where you saw the right one. These come first.", subject: "Wrong figure" },
  { icon: ShieldCheck, tint: "var(--t-sea)", title: "Privacy or a complaint", text: `${GRIEVANCE_OFFICER ? `Grievance officer: ${GRIEVANCE_OFFICER}. ` : ""}Use the subject "Grievance" and describe the issue.`, subject: "Grievance" },
];

export default function ContactPage() {
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Contact</h1>
        <p className="mt-2 max-w-3xl text-lg leading-relaxed">Write to <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium underline underline-offset-4">{CONTACT_EMAIL}</a>. {APP_NAME} is run by one person, who reads every message.</p>
      </div>
      <ul className="grid gap-4 md:grid-cols-3">
        {REASONS.map(({ icon: Icon, tint, title, text, subject, href }) => (
          <li key={title}>
            <a href={href ?? `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject ?? title)}`} className="card block h-full p-5">
              <span aria-hidden className="icon-tile" style={{ "--tint": tint } as React.CSSProperties}><Icon className="h-5 w-5" /></span>
              <h2 className="mt-4 t-h2">{title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed t-mid">{text}</p>
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm t-muted">Replies usually take a day or two, Monday to Friday. Account problems come first.</p>
    </main>
  );
}
