import { createHash } from "node:crypto";

// Password rules, following OWASP ASVS 5.0 (6.2): length matters, mixing in symbols does not,
// and a password already known to thieves is refused however long it is. Set the same minimum
// in Supabase, which holds for anyone who calls it directly.
export const MIN_PASSWORD = 10;
/** Supabase stores passwords with bcrypt, which reads no further than this many bytes. */
const MAX_BYTES = 72;

/** Too easy to guess on this site in particular, whatever is typed around them. */
const OUR_WORDS = ["bazaardots", "bazaar", "stockaar", "stockmarket", "sharemarket", "password", "sensex", "nifty"];

/** Used when the list of stolen passwords cannot be reached. */
const COMMON = new Set("1234567890 0123456789 9876543210 0987654321 1234567891 12345678910 123456789a 1q2w3e4r5t q1w2e3r4t5 1qaz2wsx3edc qwertyuiop qwerty1234 qwerty12345 qwerty123456 asdfghjkl1 abcd123456 abc1234567 aaaaaaaaaa 0000000000 1111111111 1111111111a 9999999999 iloveyou12 iloveyou123 india12345 india123456 welcome123 welcome1234 letmein123 admin12345 administrator jaishreeram jaimatadi123 krishna123 ganesh1234 changeme123".split(" "));

export function passwordProblem(password: string, email = ""): string | null {
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters. A short sentence works well.`;
  if (new TextEncoder().encode(password).length > MAX_BYTES) return "That password is too long. Use up to 72 characters.";
  const name = email.split("@")[0].toLowerCase();
  let rest = password.toLowerCase();
  for (const word of [...OUR_WORDS, ...(name.length >= 4 ? [name] : [])]) rest = rest.split(word).join("");
  if (rest.length < 6) return "That is too easy to guess. Leave out your email, our name and words such as “password”.";
  return null;
}

/**
 * Whether a password has turned up in a known leak. Only the first five characters of its
 * fingerprint leave this server, which fit hundreds of other passwords too, so haveibeenpwned.com
 * never learns the password. When it does not answer, a short list of the commonest ones is used:
 * nobody is kept from signing up because another service is down.
 */
export async function passwordLeaked(password: string): Promise<boolean> {
  if (COMMON.has(password.toLowerCase())) return true;
  const hash = createHash("sha1").update(password).digest("hex").toUpperCase();
  try {
    const res = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, { headers: { "Add-Padding": "true" }, signal: AbortSignal.timeout(2500), cache: "no-store" });
    if (!res.ok) return false;
    const rest = hash.slice(5);
    return (await res.text()).split("\n").some((line) => { const [end, seen] = line.trim().split(":"); return end === rest && Number(seen) > 0; });
  } catch {
    return false;
  }
}

export const LEAKED = "This password has appeared in a known leak from another site, so it is not safe. Choose a different one.";

/** Everything a new password must pass, in the order that costs least. */
export async function newPasswordProblem(password: string, email?: string): Promise<string | null> {
  return passwordProblem(password, email) ?? ((await passwordLeaked(password)) ? LEAKED : null);
}
