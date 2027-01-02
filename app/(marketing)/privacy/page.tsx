import Link from "next/link";
import { Lock } from "lucide-react";
import { APP_NAME, CONTACT_EMAIL, GRIEVANCE_OFFICER } from "@/lib/constants";
import { preview } from "@/lib/seo";

export const revalidate = 86400;

export const metadata = preview({
  title: "Privacy Policy",
  description: `What personal data ${APP_NAME} collects, why, who processes it, and how to export or delete it.`,
  alternates: { canonical: "/privacy" },
});

function ContactLink() {
  return <a className="text-brand" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
}

export default function PrivacyPage() {
  return (
    <main className="space-y-8">
      <section className="page-head">
        <h1 className="t-hero">
          Privacy Policy
        </h1>
        <p className="mt-3 text-sm text-muted">Last updated: 2 January 2027</p>
      </section>

      <article className="card max-w-4xl p-5 sm:p-8 space-y-6 text-sm leading-relaxed text-fg/90 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-fg [&_h2]:mt-2 [&_p]:mt-2">
        <p>
          This policy describes what {APP_NAME} (&quot;we&quot;) collects, how we use it, and your rights under Indian
          law, including the Digital Personal Data Protection Act, 2023.
        </p>

        <section>
          <h2>1. What we collect</h2>
          <p><strong>Account:</strong> your email address and a hashed password, or your Google account identifier, name and email if you sign in with Google.</p>
          <p><strong>What you save:</strong> your watchlist, alerts, the holdings you enter in Portfolio Doctor, and your research-assistant chats.</p>
          <p><strong>Notifications:</strong> only if you turn them on for a phone or computer. Your browser then gives us an address at its maker&apos;s notification service and the keys to seal messages for that device. We keep these with a name such as &ldquo;Chrome on Android&rdquo; and the date.</p>
          <p><strong>Newsletter:</strong> your email address and whether you are subscribed.</p>
          <p><strong>What you tell us:</strong> your message, the address of the page you sent it from, and your email if you leave it for an answer. We keep them until you ask us to delete them. A vote on an idea is kept with a random number your browser made up, so that it counts once.</p>
          <p><strong>Technical:</strong> your IP address, used for a short time to limit abuse, and standard server logs. To limit guessing we count login attempts for up to an hour under a scrambled form of your email and IP address.</p>
          <p><strong>Two-step login:</strong> if you turn it on, the key your authenticator app shares with our sign-in service.</p>
          <p><strong>Payments:</strong> paid plans are paused. If they open, Razorpay will handle payment and we will store only subscription IDs and status, never card details or UPI PINs.</p>
        </section>

        <section>
          <h2>2. Why we use it</h2>
          <p>
            We use this data to run your account, send the alerts and newsletter you ask for, answer research
            questions, and prevent abuse. We rely on the consent you give when you sign up or subscribe. We do not
            sell personal data or use it for advertising.
          </p>
        </section>

        <section>
          <h2>3. Cookies and browser storage</h2>
          <p>
            We set only the cookies needed to sign you in and keep you signed in. Your browser also stores
            preferences such as theme, the stocks you opened and picked, the days you came, and how long you use each tool and each part of a company page, which suggestions you take or skip, at what time of day, and the monthly amount you last typed into a calculator. This decides what your desk shows first, which cards and next steps you see, and what “Made for you” suggests. It is worked out on your device and is not sent to us. You can see it, correct it, switch it off or clear it under Today's cards, “What it has learnt”. If you tap the microphone to ask by voice, your browser turns your speech into text, which for some browsers happens on Google's or Apple's servers. We receive only the text. We count page visits with Vercel Web Analytics, which sets no cookies and does not follow you to other sites. Your browser also remembers which place first brought you here, such as WhatsApp or Google, and we count visits, shares and sign-ups by that place. The count holds only the name of the place and the sort of page, never who you are or which company you looked at. We do not use advertising cookies.
          </p>
        </section>

        <section>
          <h2>4. Who processes it</h2>
          <p>
            Supabase (database and sign-in), Upstash (cache and rate limits), Vercel (hosting), Resend (email), and
            Google if you sign in with Google. Razorpay will process payments if paid plans open.
          </p>
          <p>
            A notification travels through the service your browser uses: Google, Apple, Mozilla or Microsoft. It is
            encrypted for your device, so they pass it on without being able to read it.
          </p>
          <p>
            When you use an AI feature, the text you send goes to Groq or NVIDIA to produce the answer. In Portfolio
            Doctor that includes your holdings and any screenshot you upload, so crop out your name and account number
            first. The research assistant may also send a search query to Serper.
          </p>
          <p>
            When you choose a password, we check it against known leaks with Have I Been Pwned. It receives five
            characters of a scrambled form of the password, which many passwords share, and nothing about you.
          </p>
          <p>Some of these companies process data outside India.</p>
        </section>

        <section>
          <h2>5. How long we keep it</h2>
          <p>
            We keep account data until you delete your account. Deleting it removes your profile, watchlist, alerts,
            portfolio checks, chats, notification devices and newsletter subscription from our live database. A
            device&apos;s address goes as soon as you turn its notifications off, log out of it with our log-out button,
            or its service tells us it is gone. Portfolio checks made without
            an account are not saved; the answer is held for up to six hours, with nothing that says who asked. Backups and provider logs expire on those providers&apos; own schedules,
            and we may keep records that tax law requires.
          </p>
        </section>

        <section>
          <h2>6. Your rights</h2>
          <p>
            You can access, correct and erase your data, withdraw consent, and nominate someone to act for you.
            Signed-in users can export or delete their data from the{" "}
            <Link className="text-brand" href="/account">account page</Link>. Every newsletter has an unsubscribe
            link. For anything else, email <ContactLink />.
          </p>
        </section>

        <section>
          <h2>7. Grievances</h2>
          <p>
            {GRIEVANCE_OFFICER ? `Grievance officer: ${GRIEVANCE_OFFICER}. ` : ""}
            Email <ContactLink /> with the subject &ldquo;Grievance&rdquo;. If we do not resolve it, you may complain
            to the Data Protection Board of India.
          </p>
        </section>

        <section>
          <h2>8. Children</h2>
          <p>{APP_NAME} is for people aged 18 and over. If you believe a minor has given us data, tell us and we will delete it.</p>
        </section>

        <section>
          <h2>9. Security</h2>
          <p>
            Connections are encrypted with TLS, and database rules limit each user to their own records. No system is
            perfectly secure, so use a strong password that you do not use elsewhere. If a breach affects your data,
            we will notify you and the Data Protection Board.
          </p>
        </section>

        <section>
          <h2>10. Changes</h2>
          <p>We will update the date above when this policy changes, and email account holders about material changes.</p>
        </section>
      </article>
    </main>
  );
}
