import { Mail, Twitter, Linkedin, Clock, MessageCircle } from "lucide-react";
import { APP_NAME, CONTACT_EMAIL, GRIEVANCE_OFFICER } from "@/lib/constants";

export const revalidate = 86400;

export const metadata = {
  title: "Contact",
  description: "Contact Stockaar for support, privacy requests and grievances.",
  alternates: { canonical: "/contact" },
};


export default function ContactPage() {
  return (
    <main className="space-y-8">
      <section className="page-head">
        <h1 className="t-hero">
          Talk to a human
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-muted md:text-base">
          Question, bug, feature request, partnership — every message reaches
          the founder directly. {APP_NAME} is a one-person team and proud of
          it.
        </p>
      </section>

      <section className="grid gap-5 md:grid-cols-3">
        <ContactCard
          icon={<Mail className="h-5 w-5" />}
          label="Email"
          value={CONTACT_EMAIL}
          href={`mailto:${CONTACT_EMAIL}`}
        />
        <ContactCard
          icon={<Twitter className="h-5 w-5" />}
          label="Twitter / X"
          value="@stockaar"
          href="https://twitter.com/stockaar"
        />
        <ContactCard
          icon={<Linkedin className="h-5 w-5" />}
          label="Founder DM"
          value="LinkedIn"
          href="https://linkedin.com/in/stockaar"
        />
      </section>

      <section className="surface-strong p-6">
        <h2 className="num-display text-lg font-bold">Privacy requests and grievances</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {GRIEVANCE_OFFICER ? `Grievance officer: ${GRIEVANCE_OFFICER}. ` : ""}
          Email {CONTACT_EMAIL} with the subject &ldquo;Grievance&rdquo; and describe the issue.
        </p>
      </section>

      <section className="surface-strong p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-brand text-brand-fg shadow-pop">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="num-display text-lg font-bold">Response time</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              We typically reply within{" "}
              <span className="font-medium text-fg">24–48 hours</span> during
              IST business hours (Mon–Fri, 10:00–18:00). Billing and account
              issues are prioritised and usually answered the same day.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}

function ContactCard({
  icon,
  label,
  value,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  href: string;
}) {
  return (
    <a
      href={href}
      target={href.startsWith("http") ? "_blank" : undefined}
      rel={href.startsWith("http") ? "noopener noreferrer" : undefined}
      className="surface p-6 transition-all hover:border-brand/40 hover:shadow-glow"
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-brand-fg shadow-pop">
        {icon}
      </div>
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 text-base font-medium text-brand">{value}</div>
    </a>
  );
}
