import type { MetadataRoute } from "next";
import { BRAND_ASCII } from "@/lib/constants";

const shot = (name: string, label: string) => ({ src: `/app/${name}.jpg`, sizes: "824x1740", type: "image/jpeg", form_factor: "narrow" as const, label });
const icons = [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }];

/** What a phone shows while installing, and how the installed app opens. The two paper colours match app/globals.css. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: `${BRAND_ASCII}: Indian stock research`,
    short_name: BRAND_ASCII,
    description: "Free research on 750 NSE companies: scans with every rule shown, results in plain words and each company's story in thirty seconds.",
    lang: "en-IN",
    categories: ["finance"],
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f9f8f5",
    theme_color: "#f9f8f5",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Android's install window shows these in place of a small bar.
    screenshots: [shot("home", "Ask for stocks in your own words"), shot("stock", "Six plain answers on every company"), shot("story", "A company's year in thirty seconds"), shot("scans", "Ready-made lists, each with its rule")],
    // Hold the icon on Android to open one of these.
    shortcuts: [
      { name: "Today's market", short_name: "Market", url: "/dashboard", icons },
      { name: "Scans", url: "/scans", icons },
      { name: "Watchlist", url: "/watchlist", icons },
      { name: "Guess the company", short_name: "Riddle", url: "/play", icons },
    ],
  };
}
