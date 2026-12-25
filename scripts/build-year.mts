// Writes the finished film of a calendar year to lib/year-films.json, so that its page stays
// right once the prices we hold no longer reach back to January. Run it in the first days of
// the new year:  npm run year -- 2026
import fs from "node:fs";
import { getIndexFile, getStockDays } from "../lib/market-days";
import { getFutures } from "../lib/futures-days";
import { yearFilm, type YearFilm } from "../lib/year-film";

const year = Number(process.argv[2] ?? new Date().getUTCFullYear()), at = new URL("../lib/year-films.json", import.meta.url);
const film = yearFilm(year, await getStockDays(), await getIndexFile(), await getFutures());
if (!film) throw new Error(`The prices held do not cover ${year} from its first day`);
const all = JSON.parse(fs.readFileSync(at, "utf8")) as Record<string, YearFilm>;
fs.writeFileSync(at, JSON.stringify({ ...all, [year]: film }));
console.log(`${year}: ${film.from} to ${film.to}${film.whole ? "" : ", not finished yet"}\n${film.scenes.map((s) => `- ${s.says}. ${s.note}`).join("\n")}`);
process.exit(0);
