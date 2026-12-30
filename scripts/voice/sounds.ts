// How a sentence of lib/spoken.ts sounds, written the way Siddhant should read it: initials as
// letters, numbers as words. Only the recorder needs it; a clip is named after the sentence itself.
import { aloud } from "../../lib/marketing/voice";

/** Written in capitals but said as a word. */
const WORDS = new Set(["ACME", "AXISCADES", "CEAT", "CORONA", "CRISIL", "DOMS", "EXIM", "GAIL", "INOX", "IPCA", "MOIL", "NESCO", "ONE", "RITES", "SEBI", "TARC", "UCO", "WAM", "HUDCO", "SAIL", "NALCO", "CUPID", "AMUL", "UNO"]);
/** Names that a rule gets wrong. */
const NAMES: [RegExp, string][] = [[/\b360 ONE WAM\b/, "three sixty One Wam"], [/\bOne 97\b/, "One ninety seven"], [/\bDr\.? /g, "Doctor "], [/\bInvITs\b/g, "Invits"], [/\bLtd\b\.?/g, "Limited"], [/\bVa Tech Wabag\b/g, "V A Tech Wah bug"], [/\bIndegene\b/g, "Indijeen"], [/\bPfaudler\b/g, "Faudler"]];

export function sounds(line: string): { text: string; words: string[] } {
  let s = line;
  for (const [from, to] of NAMES) s = s.replace(from, to);
  // "Fifty of" runs together and could be fifteen. "Fifty out of" could not.
  s = s.replace(/\b([3-9]0) of every 100\b/g, "$1 out of every 100");
  s = s.replace(/\b(?:[A-Z]\.\s?){1,}(?=[A-Z\s]|$)/g, (m) => `${m.replace(/[.\s]/g, " ").trim().split(/\s+/).join(" ")} `)
    .replace(/([A-Za-z])(\d)/g, "$1 $2").replace(/(\d)([A-Za-z])/g, "$1 $2")
    .replace(/\b[A-Z]{2,}\b/g, (w) => (WORDS.has(w) ? w[0] + w.slice(1).toLowerCase() : [...w].join(" ")))
    .replace(/\s*\/\s*/g, " and ").replace(/\s+/g, " ").replace(/\s*\.+$/, ".").trim();
  const said = aloud(s);
  return { text: said.join(" "), words: said.flatMap((w) => w.split(" ").filter((x) => /\p{L}/u.test(x))) };
}
