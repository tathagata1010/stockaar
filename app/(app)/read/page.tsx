import { notFound } from "next/navigation";
import { pageUser } from "@/lib/auth/user";
import { decodeReadUrl } from "@/lib/news/href";
import { ReaderView, InvalidTargetView, isInvalidTarget } from "@/components/reader/ReaderView";

export const dynamic = "force-dynamic";

export const metadata = {
  robots: { index: false, follow: false },
  title: "Reader",
};

export default async function ReadPage({ searchParams }: { searchParams: Promise<{ u?: string }> }) {
  const { u } = await searchParams;
  if (!u) notFound();
  await pageUser(`/read?u=${encodeURIComponent(u)}`);
  const decoded = decodeReadUrl(u);
  if (!decoded) notFound();
  if (isInvalidTarget(decoded)) return <InvalidTargetView />;
  return <ReaderView target={decoded} />;
}
