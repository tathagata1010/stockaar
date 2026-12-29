import { inflateRawSync } from "node:zlib";

/** The one file inside a zip. */
export function unzip(zip: Buffer): string {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (end < 0) throw new Error("not a zip file");
  const dir = zip.readUInt32LE(end + 16), size = zip.readUInt32LE(dir + 20), at = zip.readUInt32LE(dir + 42), from = at + 30 + zip.readUInt16LE(at + 26) + zip.readUInt16LE(at + 28), body = zip.subarray(from, from + size);
  return (zip.readUInt16LE(dir + 10) === 0 ? body : inflateRawSync(body)).toString("utf8");
}

/** One named file out of a zip that holds several, such as a sheet out of a workbook. */
export function unzipText(zip: Buffer, name: string): string | null {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (end < 0) return null;
  for (let dir = zip.readUInt32LE(end + 16), left = zip.readUInt16LE(end + 10); left > 0; left--) {
    const long = zip.readUInt16LE(dir + 28);
    if (zip.toString("utf8", dir + 46, dir + 46 + long) === name) {
      const size = zip.readUInt32LE(dir + 20), at = zip.readUInt32LE(dir + 42), from = at + 30 + zip.readUInt16LE(at + 26) + zip.readUInt16LE(at + 28), body = zip.subarray(from, from + size);
      return (zip.readUInt16LE(dir + 10) === 0 ? body : inflateRawSync(body)).toString("utf8");
    }
    dir += 46 + long + zip.readUInt16LE(dir + 30) + zip.readUInt16LE(dir + 32);
  }
  return null;
}
