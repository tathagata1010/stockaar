// A stand-in for Supabase, for tests and for trying the login pages on this computer without
// touching the live project: `npx tsx scripts/fake-supabase.mts` listens on port 54321.
//
// The database is real Postgres (PGlite, in memory) with every migration in supabase/migrations
// applied, so the row rules being tested are the ones that ship. The login half answers the few
// calls our code makes, the way Supabase's own server does. Nothing here is used by the app.
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export type Claims = Record<string, unknown> & { sub?: string };

/** What Supabase sets up before the first migration runs. New tables start open to everyone there, so they do here. */
const BASE = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, created_at timestamptz default now());
  create table auth.mfa_factors (id uuid primary key, user_id uuid references auth.users(id) on delete cascade, status text not null);
  create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`;

export async function openDatabase(upTo = Infinity): Promise<PGlite> {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec("create extension pgcrypto;" + BASE);
  const dir = path.join(root, "supabase/migrations");
  for (const f of readdirSync(dir).sort()) if (Number(f.slice(0, 4)) <= upTo) await db.exec(readFileSync(path.join(dir, f), "utf8"));
  return db;
}

export type Role = "anon" | "authenticated" | "service_role";
/** Runs one statement as the database sees a request: with that role and that person's token. */
export async function as<T = Record<string, unknown>>(db: PGlite, role: Role, claims: Claims | null, sql: string, args: unknown[] = []): Promise<{ rows: T[]; affectedRows?: number }> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [claims ? JSON.stringify(claims) : ""]);
    await tx.exec(`set local role ${role}`);
    return tx.query<T>(sql, args);
  });
}

// --- login half --------------------------------------------------------------------------------
type Factor = { id: string; status: "verified" | "unverified"; secret: string; friendly_name: string };
type Account = { id: string; email: string; password: string | null; google: boolean; confirmed: string | null; created: string; factors: Factor[]; newEmail?: string; agreed?: number };
type Session = { id: string; user: string; aal: "aal1" | "aal2"; amr: { method: string; timestamp: number }[]; refresh: string };
export type Mail = { to: string; type: "signup" | "recovery" | "email_change"; token_hash: string };

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
/** The six digits an authenticator app would show for this key now. */
export function totp(secret: string, at = Date.now()): string {
  const bits = [...secret].map((c) => B32.indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const step = Buffer.alloc(8);
  step.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const mac = createHmac("sha1", key).update(step).digest(), i = mac[19] & 15;
  return String((mac.readUInt32BE(i) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

export async function startFakeSupabase(port = 0, { tokenSeconds = 3600 } = {}) {
  const db = await openDatabase();
  const secret = randomBytes(32), anonKey = "test-public-key", serviceKey = `test-service-${randomUUID()}`;
  const accounts = new Map<string, Account>(), sessions = new Map<string, Session>(), outbox: Mail[] = [], codes = new Map<string, { user: string; challenge: string | null }>(), links = new Map<string, { user: string; type: Mail["type"] }>();
  const calls: string[] = [];

  const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const sign = (body: string) => createHmac("sha256", secret).update(body).digest("base64url");
  const token = (s: Session, a: Account) => {
    const body = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: a.id, email: a.email, role: "authenticated", aud: "authenticated", session_id: s.id, aal: s.aal, amr: s.amr, iat: now(), exp: now() + tokenSeconds })}`;
    return `${body}.${sign(body)}`;
  };
  const now = () => Math.floor(Date.now() / 1000);
  const read = (jwt: string): Claims | null => {
    const [h, p, s] = jwt.split(".");
    if (!s || sign(`${h}.${p}`) !== s) return null;
    const c = JSON.parse(Buffer.from(p, "base64url").toString()) as Claims;
    return (c.exp as number) > now() ? c : null;
  };
  const view = (a: Account) => ({
    id: a.id, aud: "authenticated", role: "authenticated", email: a.email, email_confirmed_at: a.confirmed, created_at: a.created, is_anonymous: false, app_metadata: {}, user_metadata: {},
    identities: [...(a.password ? [{ provider: "email", id: a.id }] : []), ...(a.google ? [{ provider: "google", id: a.id }] : [])],
    factors: a.factors.map((f) => ({ id: f.id, status: f.status, factor_type: "totp", friendly_name: f.friendly_name })),
  });
  const begin = (a: Account, method: string): Session => {
    const s: Session = { id: randomUUID(), user: a.id, aal: "aal1", amr: [{ method, timestamp: now() }], refresh: randomUUID() };
    sessions.set(s.id, s);
    return s;
  };
  const grant = (s: Session, a: Account) => ({ access_token: token(s, a), token_type: "bearer", expires_in: tokenSeconds, expires_at: now() + tokenSeconds, refresh_token: s.refresh, user: view(a) });
  const mail = (a: Account, type: Mail["type"], to = a.email) => { const token_hash = randomBytes(28).toString("hex"); links.set(token_hash, { user: a.id, type }); outbox.push({ to, type, token_hash }); };
  const byEmail = (email: string) => [...accounts.values()].find((a) => a.email === email);
  const endAll = (user: string, except?: string) => { for (const s of sessions.values()) if (s.user === user && s.id !== except) sessions.delete(s.id); };

  async function addAccount(email: string, password: string | null, { confirmed = true, google = false } = {}): Promise<Account> {
    const a: Account = { id: randomUUID(), email, password, google, confirmed: confirmed ? new Date().toISOString() : null, created: new Date().toISOString(), factors: [] };
    accounts.set(a.id, a);
    await db.query("insert into auth.users (id, email) values ($1, $2)", [a.id, email]);
    return a;
  }

  class Stop extends Error { constructor(public status: number, public code: string, message = code) { super(message); } }

  async function auth(method: string, route: string, q: URLSearchParams, body: Record<string, string>, bearer: string): Promise<{ status?: number; json?: unknown; to?: string }> {
    const claims = read(bearer), session = claims ? sessions.get(claims.session_id as string) : undefined, me = session && accounts.get(session.user);
    const need = () => { if (!me || !session) throw new Stop(403, "session_not_found"); return { me, session }; };
    const strong = () => { const w = need(); if (w.me.factors.some((f) => f.status === "verified") && w.session.aal !== "aal2") throw new Stop(401, "insufficient_aal"); return w; };
    const what = `${method} ${route}`;
    if (what === "POST /signup") {
      const known = byEmail(body.email);
      // Someone already here: an answer that looks just like a new account, and no email.
      if (known?.confirmed) return { json: { ...view(known), id: randomUUID(), identities: [], email_confirmed_at: null } };
      const a = known ?? (await addAccount(body.email, body.password, { confirmed: false }));
      a.password = body.password;
      mail(a, "signup");
      return { json: view(a) };
    }
    if (what === "POST /token") {
      const kind = q.get("grant_type");
      if (kind === "password") {
        const a = byEmail(body.email);
        if (!a?.password || a.password !== body.password) throw new Stop(400, "invalid_credentials", "Invalid login credentials");
        if (!a.confirmed) throw new Stop(400, "email_not_confirmed", "Email not confirmed");
        return { json: grant(begin(a, "password"), a) };
      }
      if (kind === "refresh_token") {
        const s = [...sessions.values()].find((x) => x.refresh === body.refresh_token);
        if (!s) throw new Stop(400, "refresh_token_not_found", "Invalid Refresh Token");
        s.refresh = randomUUID();
        return { json: grant(s, accounts.get(s.user)!) };
      }
      const code = codes.get(body.auth_code);
      if (!code || (code.challenge && createHash("sha256").update(body.code_verifier ?? "").digest("base64url") !== code.challenge)) throw new Stop(400, "bad_code_verifier");
      codes.delete(body.auth_code);
      const a = accounts.get(code.user)!;
      return { json: grant(begin(a, "oauth"), a) };
    }
    if (what === "GET /user") return { json: view(need().me) };
    if (what === "PUT /user") {
      const w = strong();
      if (body.password) {
        if (w.me.password === body.password) throw new Stop(422, "same_password");
        w.me.password = body.password;
        endAll(w.me.id, w.session.id);
      }
      if (body.email) {
        if (byEmail(body.email)) throw new Stop(422, "email_exists");
        w.me.newEmail = body.email; w.me.agreed = 0;
        mail(w.me, "email_change"); mail(w.me, "email_change", body.email);
      }
      return { json: view(w.me) };
    }
    if (what === "POST /logout") {
      const w = need(), scope = q.get("scope") ?? "global";
      if (scope === "local") sessions.delete(w.session.id); else endAll(w.me.id, scope === "others" ? w.session.id : undefined);
      return { status: 204 };
    }
    if (what === "POST /recover") { const a = byEmail(body.email); if (a) mail(a, "recovery"); return { json: {} }; }
    if (what === "POST /resend") { const a = byEmail(body.email); if (a && !a.confirmed) mail(a, "signup"); return { json: {} }; }
    if (what === "POST /verify") {
      const link = links.get(body.token_hash), type = body.type === "email" ? "signup" : body.type;
      if (!link || link.type !== type) throw new Stop(403, "otp_expired");
      links.delete(body.token_hash);
      const a = accounts.get(link.user)!;
      if (type === "email_change") {
        a.agreed = (a.agreed ?? 0) + 1;
        if (a.agreed < 2) return { json: { msg: "Confirmation link accepted. Please proceed to confirm link sent to the other email", code: 200 } };
        a.email = a.newEmail!;
      }
      a.confirmed ??= new Date().toISOString();
      return { json: grant(begin(a, "otp"), a) };
    }
    if (what === "GET /authorize") {
      const a = [...accounts.values()].find((x) => x.google) ?? (await addAccount("google.person@example.test", null, { google: true })), code = randomUUID();
      codes.set(code, { user: a.id, challenge: q.get("code_challenge") });
      return { to: `${q.get("redirect_to")}?code=${code}` };
    }
    if (what === "POST /factors") {
      const w = strong(), f: Factor = { id: randomUUID(), status: "unverified", secret: [...randomBytes(32)].map((b) => B32[b & 31]).join(""), friendly_name: body.friendly_name };
      w.me.factors.push(f);
      const squares = [...createHash("sha256").update(f.secret).digest()].map((b, i) => (b & 1 ? `<rect x="${(i % 8) * 10}" y="${(i >> 3) * 20}" width="10" height="20"/>` : "")).join("");
      return { json: { id: f.id, type: "totp", friendly_name: f.friendly_name, totp: { secret: f.secret, uri: "otpauth://totp/test", qr_code: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">${squares}</svg>` } } };
    }
    const [, factorId, act] = route.match(/^\/factors\/([^/]+)(?:\/(challenge|verify))?$/) ?? [];
    if (factorId) {
      const w = act || !need().me.factors.some((f) => f.status === "verified") ? need() : strong(), f = w.me.factors.find((x) => x.id === factorId);
      if (!f) throw new Stop(404, "mfa_factor_not_found");
      if (method === "DELETE") {
        w.me.factors = w.me.factors.filter((x) => x !== f);
        await db.query("delete from auth.mfa_factors where id = $1", [f.id]);
        return { json: { id: f.id } };
      }
      if (act === "challenge") return { json: { id: randomUUID(), type: "totp", expires_at: now() + 300 } };
      if (![0, -30_000].some((d) => totp(f.secret, Date.now() + d) === body.code)) throw new Stop(422, "mfa_verification_failed", "Invalid TOTP code entered");
      f.status = "verified";
      await db.query("insert into auth.mfa_factors (id, user_id, status) values ($1, $2, 'verified') on conflict do nothing", [f.id, w.me.id]);
      w.session.aal = "aal2"; w.session.amr.unshift({ method: "totp", timestamp: now() }); w.session.refresh = randomUUID();
      for (const s of sessions.values()) if (s.user === w.me.id && s.aal === "aal1") sessions.delete(s.id);
      return { json: grant(w.session, w.me) };
    }
    const gone = route.match(/^\/admin\/users\/([^/]+)$/)?.[1];
    if (gone && method === "DELETE") {
      if (bearer !== serviceKey) throw new Stop(403, "not_admin");
      accounts.delete(gone); endAll(gone);
      await db.query("delete from auth.users where id = $1", [gone]);
      return { json: {} };
    }
    throw new Stop(404, "not_found", what);
  }

  // --- database half: the few query shapes our code sends through PostgREST ---
  const id = (s: string) => { if (!/^[a-z0-9_]+$/.test(s)) throw new Stop(400, "bad_name", s); return `"${s}"`; };
  async function rest(method: string, table: string, q: URLSearchParams, body: unknown, bearer: string, h: http.IncomingHttpHeaders) {
    const claims = bearer === serviceKey || bearer === anonKey ? null : read(bearer);
    if (!claims && bearer !== serviceKey && bearer !== anonKey) throw new Stop(401, "PGRST301", "JWT expired");
    const role: Role = bearer === serviceKey ? "service_role" : claims ? "authenticated" : "anon", args: unknown[] = [], where: string[] = [];
    const put = (v: unknown) => { args.push(v !== null && typeof v === "object" ? JSON.stringify(v) : v); return `$${args.length}`; };
    // Joined rows ("alerts!inner(...)") are left to scripts/check-database-rules.mts.
    if (q.get("select")?.includes("(")) return { rows: [], count: 0 };
    let set = "";
    if (method === "PATCH") set = Object.entries(body as object).map(([k, v]) => `${id(k)} = ${put(v)}`).join(", ");
    for (const [k, v] of q) {
      if (["select", "order", "limit", "columns", "on_conflict"].includes(k)) continue;
      // None of the values our code sends this way holds a comma.
      const among = v.match(/^in\.\((.*)\)$/)?.[1];
      if (among !== undefined) { where.push(`${id(k)}::text in (${among.split(",").map((x) => put(x.replace(/^"|"$/g, ""))).join(", ") || "null"})`); continue; }
      const [, op, val] = v.match(/^(eq|gte|lte|neq)\.(.*)$/) ?? [];
      if (!op) throw new Stop(400, "bad_filter", v);
      // A time is compared as a time: written out, "2027-01-08 09:00" sorts before "2027-01-08T03:00".
      const time = /^\d{4}-\d\d-\d\dT[\d:.]+(Z|[+-]\d\d:\d\d)$/.test(val);
      where.push(`${id(k)}${time ? "" : "::text"} ${{ eq: "=", gte: ">=", lte: "<=", neq: "<>" }[op]} ${put(val)}${time ? "::text::timestamptz" : ""}`);
    }
    const cols = (q.get("select") ?? "*").split(",").map((c) => (c === "*" ? "*" : id(c.trim()))).join(", "), cond = where.length ? ` where ${where.join(" and ")}` : "";
    const back = h.prefer?.includes("return=representation") ? ` returning ${cols}` : "";
    let sql: string;
    if (method === "GET" || method === "HEAD") {
      const [col, dir] = (q.get("order") ?? "").split(".");
      sql = `select ${cols} from public.${id(table)}${cond}${col ? ` order by ${id(col)} ${dir === "desc" ? "desc" : "asc"}` : ""}${q.get("limit") ? ` limit ${Number(q.get("limit"))}` : ""}`;
    } else if (method === "POST") {
      const all = [body].flat() as Record<string, unknown>[], names = Object.keys(all[0]);
      sql = `insert into public.${id(table)} (${names.map(id).join(", ")}) values ${all.map((row) => `(${names.map((n) => put(row[n])).join(", ")})`).join(", ")}${back}`;
    } else if (method === "PATCH") sql = `update public.${id(table)} set ${set}${cond}${back}`;
    else sql = `delete from public.${id(table)}${cond}${back}`;
    const { rows } = await as(db, role, claims, sql, args);
    return { rows, count: rows.length };
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://fake"), chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const text = Buffer.concat(chunks).toString(), bearer = (req.headers.authorization ?? "").replace(/^Bearer /, "") || String(req.headers.apikey ?? "");
    const send = (status: number, json?: unknown, headers: http.OutgoingHttpHeaders = {}) => { res.writeHead(status, { "content-type": "application/json", ...headers }); res.end(json === undefined || req.method === "HEAD" ? undefined : JSON.stringify(json)); };
    calls.push(`${req.method} ${url.pathname}`);
    try {
      const body = text ? JSON.parse(text) : {};
      if (url.pathname === "/outbox") return send(200, outbox);
      if (url.pathname.startsWith("/auth/v1")) {
        const out = await auth(req.method!, url.pathname.slice(8), url.searchParams, body, bearer);
        return out.to ? send(302, undefined, { location: out.to }) : send(out.status ?? 200, out.json);
      }
      if (url.pathname.startsWith("/rest/v1/")) {
        const { rows, count } = await rest(req.method!, url.pathname.slice(9), url.searchParams, body, bearer, req.headers), range = { "content-range": `${count ? `0-${count - 1}` : "*"}/${count}` };
        if (req.headers.accept?.includes("vnd.pgrst.object")) return rows.length === 1 ? send(200, rows[0], range) : send(406, { code: "PGRST116", message: "not one row", details: `The result contains ${rows.length} rows` });
        return send(req.method === "POST" ? 201 : 200, rows, range);
      }
      send(404, { message: "not found" });
    } catch (e) {
      if (e instanceof Stop) return send(e.status, { error_code: e.code, code: e.code, msg: e.message, message: e.message });
      const p = e as { code?: string; message: string; hint?: string };
      send(p.code === "42501" ? 403 : 400, { code: p.code, message: p.message, hint: p.hint ?? null, details: null });
    }
  });
  await new Promise<void>((r) => server.listen(port, "127.0.0.1", r));
  const at = server.address() as { port: number };
  return { url: `http://127.0.0.1:${at.port}`, anonKey, serviceKey, db, accounts, sessions, outbox, calls, addAccount, close: async () => { server.closeAllConnections(); server.close(); await db.close(); } };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const fake = await startFakeSupabase(Number(process.env.PORT ?? 54321));
  console.log(JSON.stringify({ url: fake.url, anonKey: fake.anonKey, serviceKey: fake.serviceKey }));
}
