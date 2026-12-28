import type { Metadata } from "next";

// Made for each visit: these pages only run scripts carrying that visit's one-time code (lib/csp.js).
export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: true } };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return children;
}
