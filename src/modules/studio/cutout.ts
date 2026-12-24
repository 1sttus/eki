import path from "node:path";
import * as ort from "onnxruntime-node";
import sharp from "sharp";
import { CutoutProblem } from "./scenes";

const SIDE = 320;
const MEAN = [0.485, 0.456, 0.406];
const SPREAD = [0.229, 0.224, 0.225];
/** The outline is refined at this size, then enlarged. */
const FINE = 900;

let session: Promise<ort.InferenceSession> | undefined;
const load = () =>
  (session ??= ort.InferenceSession.create(path.join(process.cwd(), "models", "silueta.onnx"), { intraOpNumThreads: 2 }).catch((error) => {
    session = undefined;
    throw error;
  }));

/** One photo at a time, so several sellers at once cannot use up the memory. */
let last: Promise<unknown> = Promise.resolve();
const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
  const mine = last.then(work, work);
  last = mine.catch(() => {});
  return mine;
};

/** For each pixel, how likely it is to belong to the main thing in the photo, from 0 to 1. */
async function findSubject(photo: Buffer) {
  const pixels = await sharp(photo).resize(SIDE, SIDE, { fit: "fill" }).raw().toBuffer();
  const input = new Float32Array(3 * SIDE * SIDE);
  for (let i = 0; i < SIDE * SIDE; i++) for (let c = 0; c < 3; c++) input[c * SIDE * SIDE + i] = (pixels[i * 3 + c]! / 255 - MEAN[c]!) / SPREAD[c]!;
  const model = await load();
  const result = await model.run({ [model.inputNames[0]!]: new ort.Tensor("float32", input, [1, 3, SIDE, SIDE]) });
  const map = result[model.outputNames[0]!]!.data as Float32Array;
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i < SIDE * SIDE; i++) { low = Math.min(low, map[i]!); high = Math.max(high, map[i]!); }
  if (high - low < 0.2) throw new CutoutProblem("We could not tell the product from the background. Try a photo with the product alone on a plain surface.");
  return Uint8Array.from({ length: SIDE * SIDE }, (_, i) => (255 * (map[i]! - low)) / (high - low));
}

/** Mean over a square around each pixel, in time that does not depend on the square's size. */
function blur(from: Float32Array, width: number, height: number, r: number) {
  const sums = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += from[y * width + x]!;
      sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1]! + row;
    }
  }
  const to = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - r) * (width + 1);
    const bottom = Math.min(height, y + r + 1) * (width + 1);
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - r);
      const right = Math.min(width, x + r + 1);
      to[y * width + x] = (sums[bottom + right]! - sums[top + right]! - sums[bottom + left]! + sums[top + left]!) / ((right - left) * ((bottom - top) / (width + 1)));
    }
  }
  return to;
}

/** A guided filter (He et al.): pulls the model's soft outline onto the real edges in the photo. */
function followEdges(light: Float32Array, mask: Float32Array, width: number, height: number) {
  const r = Math.max(2, Math.round(Math.max(width, height) / 110));
  const each = (a: Float32Array, b: Float32Array) => a.map((v, i) => v * b[i]!);
  const mean = (a: Float32Array) => blur(a, width, height, r);
  const mI = mean(light);
  const mP = mean(mask);
  const mII = mean(each(light, light));
  const mIP = mean(each(light, mask));
  const a = mI.map((m, i) => (mIP[i]! - m * mP[i]!) / (mII[i]! - m * m + 0.0004));
  const b = mP.map((m, i) => m - a[i]! * mI[i]!);
  const mA = mean(a);
  const mB = mean(b);
  return light.map((v, i) => mA[i]! * v + mB[i]!);
}

/**
 * Cuts the main thing out of a photo. The result is trimmed, with a clear margin of 2 pixels on each side where the
 * whole product was in the picture and no margin where the photo cut it off. compose() reads that to place it.
 */
export const cutOut = (photo: Buffer) => inTurn(async () => {
  const { data: color, info } = await sharp(photo).toColourspace("srgb").flatten({ background: "#ffffff" }).raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const raw = { raw: { width, height, channels: 3 as const } };
  const map = await findSubject(await sharp(color, raw).png({ compressionLevel: 0 }).toBuffer());

  const scale = Math.min(1, FINE / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const guide = await sharp(color, raw).resize(w, h, { fit: "fill" }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const rough = await sharp(map, { raw: { width: SIDE, height: SIDE, channels: 1 } }).resize(w, h, { fit: "fill", kernel: "cubic" }).extractChannel(0).raw().toBuffer();
  const light = Float32Array.from({ length: w * h }, (_, i) => guide.data[i * guide.info.channels]! / 255);
  const fine = followEdges(light, Float32Array.from(rough, (v) => v / 255), w, h);
  // Starting above zero trims the thin rim that still holds some of the old background.
  const firm = Buffer.from(Uint8Array.from(fine, (v) => { const t = Math.min(1, Math.max(0, (v - 0.4) / 0.45)); return 255 * t * t * (3 - 2 * t); }));
  const alpha = await sharp(firm, { raw: { width: w, height: h, channels: 1 } }).resize(width, height, { fit: "fill", kernel: "cubic" }).extractChannel(0).raw().toBuffer();

  let [left, right, top, bottom, covered] = [width, -1, height, -1, 0];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (alpha[y * width + x]! > 24) {
    covered++;
    if (x < left) left = x;
    if (x > right) right = x;
    if (y < top) top = y;
    if (y > bottom) bottom = y;
  }
  const share = covered / (width * height);
  if (share < 0.01) throw new CutoutProblem("We could not find a product in this photo. Try one with the product closer and in good light.");
  if (share > 0.97) throw new CutoutProblem("The product fills the whole photo, so there is no background to change. Step back a little and take it again.");

  const near = 3;
  const margin = { left: left > near ? 2 : 0, right: right < width - 1 - near ? 2 : 0, top: top > near ? 2 : 0, bottom: bottom < height - 1 - near ? 2 : 0 };
  const area = { left, top, width: right - left + 1, height: bottom - top + 1 };
  const joined = await sharp(color, raw).joinChannel(alpha, { raw: { width, height, channels: 1 } }).png({ compressionLevel: 1 }).toBuffer();
  const { data, info: size } = await sharp(joined).extract(area).extend({ ...margin, background: "#00000000" }).webp({ quality: 90, alphaQuality: 95 }).toBuffer({ resolveWithObject: true });
  return { bytes: data, mime: "image/webp", width: size.width, height: size.height };
});
