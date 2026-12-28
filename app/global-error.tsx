"use client";

import { useEffect, useState } from "react";

const RETRIED = "stockaar:reloaded-at";

/**
 * Shown when a page breaks before our own layout loads, most often because the
 * connection dropped. It reloads once by itself, then leaves it to the reader.
 * Styles are inline because the stylesheet may be what failed to arrive.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    console.error(error);
    let last = 0;
    try { last = Number(sessionStorage.getItem(RETRIED) ?? 0); } catch { return; }
    if (Date.now() - last < 60_000) return;
    setWaiting(true);
    const timer = setTimeout(() => {
      try { sessionStorage.setItem(RETRIED, String(Date.now())); } catch { return; }
      window.location.reload();
    }, 1500);
    return () => clearTimeout(timer);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", fontFamily: "system-ui, sans-serif", background: "#fff", color: "#182642" }}>
        <main style={{ maxWidth: 420, padding: 24 }}>
          <p style={{ fontWeight: 700, margin: 0 }}>bazaard<span style={{ display: "inline-block", width: "0.54em", height: "0.54em", borderRadius: "50%", background: "#e08c00", margin: "0 0.05em" }} />ts</p>
          <h1 style={{ fontSize: 26, lineHeight: 1.25, margin: "20px 0 8px" }}>This page did not load</h1>
          <p style={{ fontSize: 15, lineHeight: 1.6, margin: 0, color: "#4a5364" }}>{waiting ? "The connection dropped. Trying again\u2026" : "The connection dropped, or something went wrong on our side. Trying again often works."}</p>
          <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
            <button type="button" onClick={() => window.location.reload()} style={{ font: "inherit", fontSize: 14, fontWeight: 500, padding: "9px 16px", borderRadius: 6, border: 0, background: "#182642", color: "#fff", cursor: "pointer" }}>Try again</button>
            {/* A plain link, because the app's own navigation is what just failed. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ fontSize: 14, padding: "9px 16px", borderRadius: 6, border: "1px solid #d9dde4", color: "inherit", textDecoration: "none" }}>Home</a>
          </div>
          {error.digest && <p style={{ fontSize: 12, color: "#5e6674", marginTop: 16 }}>Code {error.digest}</p>}
        </main>
      </body>
    </html>
  );
}
