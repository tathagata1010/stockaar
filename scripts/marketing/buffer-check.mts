// Checks the Buffer key in .env.local without publishing anything: which accounts it
// reaches, and which of them X, LinkedIn and Facebook posts would go to.
//   node node_modules/tsx/dist/cli.mjs scripts/marketing/buffer-check.mts
//   ... --draft    also saves today's feature post, with its picture, as a draft in Buffer
// Never prints the key.
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
const { BUFFER_CHANNELS, bufferAccounts, pickAccount, postViaBuffer, usesBuffer } = await import("../../lib/marketing/buffer");
if (!usesBuffer()) {
  console.error("Put BUFFER_API_KEY in .env.local first.");
  process.exit(2);
}

try {
  const accounts = await bufferAccounts();
  console.log(`Buffer key: OK. Connected accounts: ${accounts.length || "none yet"}`);
  for (const a of accounts) console.log(`  ${a.service} ${a.type}: ${a.name}${a.isDisconnected ? " (needs connecting again)" : ""}${a.isLocked ? " (locked)" : ""}`);
  let bad = 0;
  const ready: (typeof BUFFER_CHANNELS)[number][] = [];
  for (const c of BUFFER_CHANNELS) {
    const p = pickAccount(c, accounts);
    if ("account" in p) ready.push(c);
    if ("error" in p) bad++;
    console.log(`${c}: ${"account" in p ? `posts would go to ${p.account.name}` : "error" in p ? p.error : `skipped, ${p.skipped}`}`);
  }
  if (process.argv.includes("--draft")) {
    const { buildOffering } = await import("../../lib/marketing/compose");
    const { renderCard } = await import("../../lib/marketing/card");
    const { displayLink } = await import("../../lib/marketing/links");
    const { siteUrl } = await import("../../lib/seo");
    const { istDate } = await import("../../lib/marketing/text");
    const post = buildOffering(istDate()).posts[0];
    const png = await renderCard(post.card, "landscape", displayLink(siteUrl()));
    for (const c of ready) {
      const r = await postViaBuffer(c, post, { png }, { draft: true });
      if (!r.ok) bad++;
      console.log(`${c}: ${r.ok ? "draft saved in Buffer with its picture; delete it there when you have seen it" : `draft failed: ${r.error ?? r.skipped}`}`);
    }
  }
  process.exit(bad ? 1 : 0);
} catch (e) {
  console.error(`Buffer check failed: ${(e as Error).message}`);
  process.exit(1);
}
