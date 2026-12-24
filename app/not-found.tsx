import { NotFoundBody } from "@/components/shell/NotFound";
import { SiteHeader } from "@/components/shell/SiteHeader";

export const metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6">
        <NotFoundBody />
      </main>
    </>
  );
}
