// The day's feature film: pictures of one part of the live site, played as the script in
// offerings.ts says. Playwright drives only our own pages; it never signs in anywhere.
import { makeFilm, type Film } from "./film";
import type { Offering } from "./offerings";
import { photograph } from "./takes";
import { shortDay } from "./text";

export async function makeFeature(o: Offering, opts: { baseUrl: string; site: string; date: string; voice: string; outDir: string; log?: (msg: string) => void }): Promise<Film> {
  const takes = await photograph(o.tour, { baseUrl: opts.baseUrl });
  const film = await makeFilm({
    shots: o.film(takes.facts), takes, voice: opts.voice, date: opts.date, site: opts.site, outDir: opts.outDir, name: `feature-${o.id}`, log: opts.log,
    fine: (show) => (["phone", "cards", "versus"].includes(show) ? `Screens of ${shortDay(opts.date)}, ${opts.site}` : ""),
  });
  return { ...film, notes: [...takes.missing.map((m) => `not found on the page: ${m}`), ...film.notes] };
}
