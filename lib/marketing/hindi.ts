// Hindi for the videos: how each word on the screen sounds, with numbers written out, and the
// few words the screens themselves say. Everything spoken is in Devanagari, English names too,
// because the voice reads mixed letters badly.

// Hindi has its own word for every number up to a hundred.
const TO_99 = ("शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस " +
  "बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस " +
  "चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ " +
  "साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी " +
  "अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे").split(" ");

/** 943000 is "नौ लाख तैंतालीस हज़ार". */
export function inHindi(n: number): string {
  if (n < 100) return TO_99[n];
  for (const [size, name] of [[1e7, "करोड़"], [1e5, "लाख"], [1e3, "हज़ार"], [100, "सौ"]] as const) {
    if (n >= size) return `${inHindi(Math.floor(n / size))} ${name}${n % size ? ` ${inHindi(n % size)}` : ""}`;
  }
  return String(n);
}

/** Names and short forms, as they are said. */
const SAY: [RegExp, string][] = [
  [/^Bazaardots$/, "बाज़ार डॉट्स"], [/^F&O$/, "एफ एंड ओ"], [/^P\/E$/, "पी ई"], [/^NSE$/, "एन एस ई"], [/^BSE$/, "बी एस ई"], [/^SEBI$/, "सेबी"], [/^RBI$/, "आर बी आई"],
  [/^IPO$/, "आई पी ओ"], [/^SIP$/, "एस आई पी"], [/^Nifty$/, "निफ़्टी"], [/^Sensex$/, "सेंसेक्स"], [/^Cupid$/, "क्यूपिड"],
  [/^Zomato$/, "ज़ोमैटो"], [/^Swiggy$/, "स्विगी"], [/^TCS$/, "टी सी एस"], [/^ITC$/, "आई टी सी"], [/^Direct$/, "डायरेक्ट"], [/^Regular$/, "रेगुलर"], [/^Z$/, "ज़ेड"], [/^S$/, "एस"],
  // With its nose sound the word for a bet is heard as the word for a price.
  [/^दाँव$/, "दाव"],
];

/** What is said for each word on the screen: "₹52 हज़ार" is "बावन" and "हज़ार रुपये". */
export function soundsHindi(text: string): string[] {
  // Some letters can be stored in two ways. This file has one of them throughout.
  const words = text.normalize("NFC").split(/\s+/).filter(Boolean);
  let owed = false;
  return words.map((w, i) => {
    const tail = w.match(/[.,!?;:।]+$/)?.[0] ?? "";
    let s = w.slice(0, w.length - tail.length).replace(/[“”"()]/g, "");
    if (s.startsWith("₹")) { s = s.slice(1); owed = true; }
    s = s.replace(/(\d),(?=\d)/g, "$1").replace(/%$/, " परसेंट")
      // One and a half, and two and a half, have words of their own before an amount.
      .replace(/^(1|2)\.50?$/, (x, whole: string) => (/^(?:हज़ार|लाख|करोड़|गुना)/.test(words[i + 1] ?? "") ? (whole === "1" ? "डेढ़" : "ढाई") : x))
      .replace(/(\d+)(?:\.(\d+))?/g, (_, whole: string, part?: string) => inHindi(Number(whole)) + (part ? ` पॉइंट ${[...part].map((d) => TO_99[Number(d)]).join(" ")}` : ""));
    for (const [re, to] of SAY) s = s.replace(re, to);
    s = s.replace(/(\p{L}\p{M}*)[-–](?=\p{L})/gu, "$1 ");
    // Rupees come after the whole amount: "बावन हज़ार रुपये".
    if (owed && !/^(?:हज़ार|लाख|करोड़)/.test(words[i + 1] ?? "")) { s += " रुपये"; owed = false; }
    return `${s}${tail}`.replace(/\s+/g, " ").trim();
  });
}

/** Said aloud, this has to be letters the voice can read: no digits, no signs, no Latin left over. */
export const unreadable = (text: string): string[] => soundsHindi(text).filter((w) => /[A-Za-z0-9₹%&]/.test(w));

/** The words the screens themselves show. */
export const SCREEN = {
  en: { headlines: "headlines in a day, from", rose: "rose", fell: "fell", follow: "Follow for a new story every day", voice: "The voice is computer-made." },
  hi: { headlines: "ख़बरें एक दिन में, इन अख़बारों से", rose: "चढ़े", fell: "गिरे", follow: "रोज़ एक नई कहानी के लिए फ़ॉलो करें", voice: "आवाज़ कंप्यूटर से बनी है।" },
} as const;
/** Hindi in front; the English line stays as it is on every page of the site. */
export const DISCLAIMER_HI = "सिर्फ़ जानकारी के लिए। यह निवेश की सलाह नहीं है।";
