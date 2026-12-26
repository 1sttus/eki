/** Kept under the request limit of the hosts èki runs on. Vercel refuses anything over 4.5 MB. */
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
export const PHOTO_TOO_BIG = "That photo is over 4 MB. Choose a smaller one.";

const SMALL_ENOUGH = 1024 * 1024;
const LONGEST_SIDE = 1600;

/** Makes a large photo smaller in the browser, so phone photos upload quickly and use less data. */
export async function shrinkPhoto(file: File): Promise<File> {
  if (file.size <= SMALL_ENOUGH) return file;
  try {
    const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    // JPEG has no transparency, so only photos that were JPEG already become one.
    const type = file.type === "image/jpeg" ? "image/jpeg" : "image/webp";
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.88));
    return blob && blob.size < file.size ? new File([blob], file.name, { type: blob.type }) : file;
  } catch {
    // Not a picture this browser can read. The server says what is wrong with it.
    return file;
  }
}
