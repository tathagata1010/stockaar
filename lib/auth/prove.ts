import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { limited } from "@/lib/supabase/limited";
import { allowed, TOO_MANY } from "./limits";
import { codeFactor, hasPassword, signedInRecently, type Me } from "./who";

export type Proof = { password?: string; code?: string };
/** `fresh` is a new login made by the check itself. Whoever asked must use it or end it. */
export type Proved = { ok: true; fresh: SupabaseClient | null } | { ok: false; error: string };

/**
 * Makes sure the person at the keyboard is the owner, before anything that could take the account
 * away: a new password or email, two-step login, deleting it all. An open laptop is not enough.
 * With a password we ask for it again, and for the code when two-step login is on. Someone who
 * only uses Google has to have logged in within the past ten minutes.
 */
export async function proveOwner(me: Me, proof: Proof, ip: string): Promise<Proved> {
  if (!hasPassword(me.user)) {
    return signedInRecently(me.claims) ? { ok: true, fresh: null } : { ok: false, error: "Continue with Google once more, so we know it is you." };
  }
  if (!me.user.email || !proof.password) return { ok: false, error: "Enter your current password." };
  if (!(await allowed("prove", { ip, account: me.user.id }))) return { ok: false, error: TOO_MANY };

  const fresh = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false }, global: limited });
  const { error } = await fresh.auth.signInWithPassword({ email: me.user.email, password: proof.password });
  if (error) return { ok: false, error: error.status === 429 ? TOO_MANY : "That is not your current password." };
  const factor = codeFactor(me.user);
  if (factor) {
    const checked = await fresh.auth.mfa.challengeAndVerify({ factorId: factor.id, code: (proof.code ?? "").replace(/\s/g, "") });
    if (checked.error) {
      await fresh.auth.signOut({ scope: "local" });
      return { ok: false, error: "That code did not work. Use the newest one from your app." };
    }
  }
  return { ok: true, fresh };
}
