"use client";

import { useEffect } from "react";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="py-12">
      <h1 className="t-hero">This page did not load</h1>
      <p className="mt-2 max-w-md text-sm t-mid">Something went wrong on our side, or a data source did not answer. Trying again often works.</p>
      <button type="button" onClick={reset} className="btn-brand mt-5">Try again</button>
      {error.digest && <p className="mt-4 t-caption">If you write to us about this, include the code {error.digest}.</p>}
    </main>
  );
}
