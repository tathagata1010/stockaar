// Renders every icon file from the two SVG sources, so they can never drift apart.
// Sources: public/icon.svg (tabs), public/icon-square.svg (phones), public/icon-maskable.svg (Android).
// Run after changing a source: npm run icons
import fs from "node:fs";
import sharp from "sharp";

const png = (svg, size) => sharp(fs.readFileSync(svg)).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

/** An .ico file is a small header, a directory, then the PNG images themselves. */
function ico(images) {
  const head = Buffer.alloc(6 + images.length * 16);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + i * 16;
    head.writeUInt8(size >= 256 ? 0 : size, at);
    head.writeUInt8(size >= 256 ? 0 : size, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(data.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.data)]);
}

const sizes = [16, 32, 48];
fs.writeFileSync("app/favicon.ico", ico(await Promise.all(sizes.map(async (size) => ({ size, data: await png("public/icon.svg", size) })))));
// Google shows no SVG beside a result, so the page offers it a large PNG.
fs.writeFileSync("app/icon.png", await png("public/icon.svg", 192));
fs.writeFileSync("app/apple-icon.png", await png("public/icon-square.svg", 180));
fs.writeFileSync("public/icon-192.png", await png("public/icon-square.svg", 192));
fs.writeFileSync("public/icon-512.png", await png("public/icon-square.svg", 512));
fs.writeFileSync("public/icon-maskable-512.png", await png("public/icon-maskable.svg", 512));
// The small sign at the top of an Android screen when a notification arrives. Android keeps only its outline, so it has no square behind it.
fs.writeFileSync("public/badge-96.png", await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="8 6 48 52"><g fill="#fff"><circle cx="17.5" cy="15" r="5"/><circle cx="17.5" cy="26.3" r="5"/><circle cx="17.5" cy="37.7" r="5"/><circle cx="17.5" cy="49" r="5"/><circle cx="38" cy="40" r="14"/></g></svg>')).resize(96, 96, { fit: "contain", background: "#0000" }).png({ compressionLevel: 9 }).toBuffer());
console.log("icons written");
