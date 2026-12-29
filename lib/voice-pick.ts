// Which of a device's own voices tells the stories: an Indian man speaking English, as natural as
// the device has one. Names from github.com/readium/speech (json/en.json), read 29 December 2026.
// Only a rule, so it can be tested; components/film/voice.ts does the speaking.
export type Heard = Pick<SpeechSynthesisVoice, "name" | "lang" | "default"> & { voiceURI?: string };

const MAN = /prabhat|ravi\b|rishi|\baman\b|aarav|kunal|rehaan|arjun|en-in-x-en[de]\b/i;
const NATURAL = /natural|neural|premium|enhanced|siri|\baman\b|en-in-x-/i, POOR = /compact|espeak|eloquence|novelty/i;

const score = (v: Heard) => {
  const lang = v.lang.replace("_", "-").toLowerCase(), id = `${v.name} ${v.voiceURI ?? ""}`;
  if (!lang.startsWith("en")) return -1;
  const home = lang === "en-in";
  // Where somebody is from is heard first, then whether it is a person or a machine.
  return (home ? 100 : lang === "en-gb" ? 20 : lang === "en-us" ? 12 : 6) + (home && MAN.test(id) ? 50 : 0) + (NATURAL.test(id) ? 40 : 0) + (/google|online|-network/i.test(id) ? 8 : 0) - (POOR.test(id) ? 30 : 0) + (v.default ? 1 : 0);
};
export function bestVoice<V extends Heard>(all: readonly V[]): V | null {
  return all.reduce<V | null>((best, v) => (score(v) > (best ? score(best) : 0) ? v : best), null);
}
