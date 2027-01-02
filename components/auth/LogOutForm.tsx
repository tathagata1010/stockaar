"use client";

import type { ReactNode } from "react";
import { signOut } from "@/app/auth/actions";
import { quietHere } from "@/lib/push/browser";

/** Ends the session, then loads the home page afresh so nothing personal is left in this tab's memory. */
export function LogOutForm({ className, children }: { className?: string; children: ReactNode }) {
  return <form className={className} action={async () => { await quietHere(); await signOut().catch(() => {}); window.location.assign("/"); }}>{children}</form>;
}
