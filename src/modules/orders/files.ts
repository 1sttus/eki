import sharp from "sharp";

export class FileProblem extends Error {}
/** Kept under what the host lets through in one request. */
export const MAX_FILE = 4 * 1024 * 1024;
const LOOK = 1100;

/** Works out what a file really is from its first bytes, whatever it is called, and makes a small copy of a picture. */
export async function readFile(file: File) {
  if (!file.size) throw new FileProblem("That file is empty.");
  if (file.size > MAX_FILE) throw new FileProblem(`${file.name.slice(0, 60)} is over 4 MB. Put it on Google Drive, Dropbox or WeTransfer and send the link instead.`);
  const bytes = Buffer.from(await file.arrayBuffer());
  const name = file.name.normalize("NFC").replace(/[\p{C}/\\:*?"<>|]/gu, "").trim().slice(-120) || "file";
  if (bytes.subarray(0, 5).toString("latin1") === "%PDF-") return { name, mime: "application/pdf", size: bytes.length, bytes, preview: null };
  if (bytes.readUInt32BE(0) === 0x504b0304) return { name, mime: "application/zip", size: bytes.length, bytes, preview: null };
  try {
    const picture = sharp(bytes, { limitInputPixels: 60_000_000, failOn: "error" });
    const { format } = await picture.metadata();
    if (!format || !["jpeg", "png", "webp"].includes(format)) throw new Error("other kind");
    const preview = await picture.rotate().resize(LOOK, LOOK, { fit: "inside", withoutEnlargement: true }).webp({ quality: 76 }).toBuffer();
    return { name, mime: `image/${format}`, size: bytes.length, bytes, preview };
  } catch {
    throw new FileProblem("Send a JPG, PNG or WebP picture, a PDF or a ZIP. For anything else, send a link.");
  }
}

/** Marks a picture all over, so that it can be judged but not used before it is paid for. */
export async function marked(preview: Buffer) {
  const { width = 600, height = 600 } = await sharp(preview).metadata();
  const words = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><pattern id="p" width="230" height="130" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)"><text x="8" y="60" font-family="sans-serif" font-size="30" font-weight="700" fill="#fff" fill-opacity=".62" stroke="#000" stroke-opacity=".38" stroke-width="1">NOT PAID YET</text></pattern></defs><rect width="100%" height="100%" fill="url(#p)"/></svg>`);
  return sharp(preview).composite([{ input: words }]).webp({ quality: 60 }).toBuffer();
}
