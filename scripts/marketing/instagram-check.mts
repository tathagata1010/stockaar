// Checks the Instagram keys in .env.local without posting anything: reads the account
// and its daily publishing allowance, which needs the publishing permission.
//   node node_modules/tsx/dist/cli.mjs scripts/marketing/instagram-check.mts
// Never prints the token.
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
const id = process.env.INSTAGRAM_USER_ID?.trim();
const token = process.env.INSTAGRAM_ACCESS_TOKEN?.trim();
const host = process.env.INSTAGRAM_GRAPH_HOST?.trim() || "graph.instagram.com";
const version = process.env.INSTAGRAM_GRAPH_VERSION?.trim() || "v23.0";
if (!id || !token) {
  console.error("Put INSTAGRAM_USER_ID and INSTAGRAM_ACCESS_TOKEN in .env.local first.");
  process.exit(2);
}

async function get(pathAndQuery: string) {
  const sep = pathAndQuery.includes("?") ? "&" : "?";
  const res = await fetch(`https://${host}/${version}/${pathAndQuery}${sep}access_token=${encodeURIComponent(token!)}`);
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown> & { error?: { message?: string; code?: number } };
  if (!res.ok || json.error) throw new Error(`${res.status} ${json.error?.message ?? ""} (code ${json.error?.code ?? "?"})`.trim());
  return json;
}

try {
  const me = await get(`${id}?fields=username,name`);
  console.log(`Account: @${me.username} (${me.name ?? "no name"}) via ${host}`);
  const limit = (await get(`${id}/content_publishing_limit?fields=quota_usage,config`)) as { data?: { quota_usage?: number; config?: { quota_total?: number } }[] };
  const row = limit.data?.[0];
  console.log(`Publishing permission: OK. Posts used in the last 24 hours: ${row?.quota_usage ?? "?"} of ${row?.config?.quota_total ?? "?"}`);
  process.exit(0);
} catch (e) {
  console.error(`Instagram check failed: ${(e as Error).message}`);
  process.exit(1);
}
