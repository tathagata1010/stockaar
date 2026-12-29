// Draws the profile header and cover pictures for every network into marketing/brand/.
//   node node_modules/tsx/dist/cli.mjs scripts/marketing/banners.mts
// The profile picture is public/icon-512.png (the site's own icon).
import fs from "node:fs";
import path from "node:path";

const { BANNERS, renderBanner } = await import("../../lib/marketing/banner");
type BannerKind = import("../../lib/marketing/banner").BannerKind;

const out = path.resolve(process.argv[2] ?? "marketing/brand");
fs.mkdirSync(out, { recursive: true });
for (const kind of Object.keys(BANNERS) as BannerKind[]) {
  const png = await renderBanner(kind);
  fs.writeFileSync(path.join(out, `${kind}.png`), png);
  console.log(`${kind}.png  ${BANNERS[kind].width}×${BANNERS[kind].height}`);
}
fs.copyFileSync("public/icon-512.png", path.join(out, "profile-picture.png"));
console.log("profile-picture.png (copy of public/icon-512.png)");
process.exit(0);
