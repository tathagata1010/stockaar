import Link from "next/link";
import type { ReactNode } from "react";

/** The one layout every login page uses. */
export function AuthPage({ title, sub, back = { href: "/", label: "Back" }, children }: { title: string; sub?: ReactNode; back?: { href: string; label: string }; children?: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center px-6 py-10">
      <Link href={back.href} className="mb-8 self-start text-sm text-muted hover:text-fg">← {back.label}</Link>
      <h1 className="text-3xl font-bold">{title}</h1>
      {sub && <p className="mt-2 text-muted">{sub}</p>}
      {children}
    </main>
  );
}

/** Good news or a next step, as opposed to an error. */
export function Notice({ children }: { children: ReactNode }) {
  return <p role="status" className="mt-6 rounded-md border border-border bg-bg-2 px-3 py-2 text-sm">{children}</p>;
}
