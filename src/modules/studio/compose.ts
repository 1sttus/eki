import sharp from "sharp";
import { shopColors } from "@/lib/color";
import type { Scene } from "./scenes";

const W = 1200;
const H = 1500;
/** Where things stand. Products stay inside the middle square, because some designs crop to one. */
const FLOOR = 1180;
const BOX = { width: 860, height: 880 };

interface Look { wall: [string, string]; floor?: [string, string]; shadow: string; strength: number; window?: boolean }
function lookOf(scene: Scene, color: string): Look {
  const c = shopColors(color);
  switch (scene) {
    case "white": return { wall: ["#ffffff", "#f4f4f5"], shadow: "#1a1a22", strength: 0.34 };
    case "tint": return { wall: [`color-mix(${c.color} 12%)`, `color-mix(${c.color} 30%)`], shadow: c.strong, strength: 0.42 };
    case "bold": return { wall: [c.color, c.color], shadow: "#000000", strength: 0.42 };
    case "stone": return { wall: ["#d9d2c7", "#c9c0b3"], floor: ["#e4ded4", "#cfc6b9"], shadow: "#3a3024", strength: 0.5 };
    case "sun": return { wall: ["#f3d9bb", "#eac49b"], floor: ["#f7e3cb", "#ecc9a2"], shadow: "#6b3a12", strength: 0.46, window: true };
    case "night": return { wall: ["#33343c", "#141419"], floor: ["#2c2d35", "#0c0c10"], shadow: "#000000", strength: 0.85 };
  }
}

/** `color-mix(#hex n%)` in a look means that much of the colour on white. */
const solid = (value: string) => {
  const mixed = /^color-mix\((#\w{6}) (\d+)%\)$/.exec(value);
  if (!mixed) return value;
  const share = Number(mixed[2]) / 100;
  return `#${[1, 3, 5].map((i) => Math.round(255 - (255 - parseInt(mixed[1]!.slice(i, i + 2), 16)) * share).toString(16).padStart(2, "0")).join("")}`;
};

function backdrop(look: Look, k: number, shade?: { x: number; width: number }) {
  const [a, b] = look.wall.map(solid);
  const horizon = 960;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * k}" height="${H * k}" viewBox="0 0 ${W} ${H}">
    <defs>
      <radialGradient id="wall" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>
      ${look.floor ? `<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${look.floor[0]}"/><stop offset="1" stop-color="${look.floor[1]}"/></linearGradient>` : ""}
      <filter id="soft" x="-50%" y="-300%" width="200%" height="700%"><feGaussianBlur stdDeviation="46 20"/></filter>
      <filter id="touch" x="-50%" y="-300%" width="200%" height="700%"><feGaussianBlur stdDeviation="14 6"/></filter>
      <filter id="edge"><feGaussianBlur stdDeviation="10"/></filter>
      <filter id="light"><feGaussianBlur stdDeviation="12"/></filter>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#wall)"/>
    ${look.floor ? `<rect x="-20" y="${horizon}" width="${W + 40}" height="${H - horizon + 20}" fill="url(#floor)" filter="url(#edge)"/>` : ""}
    ${look.window ? `<g fill="#fff6e6" opacity="0.6" filter="url(#light)" transform="translate(230 90) skewX(-20)">${[0, 1].flatMap((x) => [0, 1, 2].map((y) => `<rect x="${x * 270 + 120}" y="${y * 260}" width="240" height="232"/>`)).join("")}</g>` : ""}
    ${shade ? `<g fill="${look.shadow}">
      <ellipse cx="${shade.x + shade.width * 0.06}" cy="${FLOOR + 6}" rx="${shade.width * 0.6}" ry="30" opacity="${look.strength * 0.75}" filter="url(#soft)"/>
      <ellipse cx="${shade.x}" cy="${FLOOR - 3}" rx="${shade.width * 0.48}" ry="9" opacity="${look.strength}" filter="url(#touch)"/>
    </g>` : ""}
  </svg>`);
}

/** Evens out a dark phone photo. The product's own colours are left alone, so buyers get what they saw. */
async function relight(cutout: Buffer) {
  const { data, info } = await sharp(cutout).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let total = 0;
  let n = 0;
  let foot: [number, number] = [info.width, 0];
  const low = info.height * 0.93;
  const edges = { top: false, bottom: false, left: false, right: false };
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    const i = (y * info.width + x) * 4;
    if (data[i + 3]! < 200) continue;
    total += data[i]! * 0.299 + data[i + 1]! * 0.587 + data[i + 2]! * 0.114;
    n++;
    if (y > low) foot = [Math.min(foot[0], x), Math.max(foot[1], x)];
    if (y === 0) edges.top = true;
    if (y === info.height - 1) edges.bottom = true;
    if (x === 0) edges.left = true;
    if (x === info.width - 1) edges.right = true;
  }
  const mean = n ? total / n / 255 : 0.5;
  // Below a middle grey, lift it part of the way there. Dark products stay dark.
  const gamma = Math.min(1.3, Math.max(1, 1 + (0.42 - mean) * 0.9));
  const table = Uint8Array.from({ length: 256 }, (_, v) => 255 * (v / 255) ** (1 / gamma));
  for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) data[i + c] = table[data[i + c]!]!;
  const bytes = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png({ compressionLevel: 0 }).toBuffer();
  return { bytes, width: info.width, height: info.height, edges, foot: foot[1] > foot[0] ? foot : ([0, info.width] as [number, number]) };
}

/** Stands a cut-out product in a studio scene. Works from the cut-out each time, so trying scenes loses no quality. */
export async function compose(cutout: Buffer, scene: Scene, color: string, width = W) {
  const item = await relight(cutout);
  const { edges } = item;
  let scale = Math.min(BOX.width / item.width, BOX.height / item.height);
  // A side the photo cut off goes against that edge of the picture, or it would hang in the air.
  if (edges.left && edges.right) scale = Math.max(scale, W / item.width);
  if (edges.bottom && !(edges.left && edges.right)) scale = Math.min((H * 0.8) / item.height, W / item.width);
  const w = Math.max(1, Math.round(item.width * scale));
  const h = Math.max(1, Math.round(item.height * scale));
  const left = edges.left === edges.right ? Math.round((W - w) / 2) : edges.left ? 0 : W - w;
  const top = edges.bottom ? H - h : edges.top ? 0 : FLOOR - h;

  const look = lookOf(scene, color);
  const stands = !edges.bottom && !edges.top;
  const shade = stands ? { x: left + ((item.foot[0] + item.foot[1]) / 2) * scale, width: Math.max(120, (item.foot[1] - item.foot[0]) * scale) } : undefined;
  // Everything above is in full-size units. Drawing at the size asked for keeps the small previews quick.
  const k = width / W;
  const canvas = { width, height: Math.round(H * k) };
  const at = { left: Math.round(left * k), top: Math.round(top * k), width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) };
  const placed = await sharp(item.bytes).resize(at.width, at.height, { fit: "fill", kernel: "lanczos3" }).sharpen({ sigma: 0.6, m1: 0.4, m2: 1.2 }).png({ compressionLevel: 0 }).toBuffer();
  // The part that reaches past the canvas is cut before placing.
  const crop = { left: Math.max(0, -at.left), top: Math.max(0, -at.top) };
  const visible = await sharp(placed).extract({ ...crop, width: Math.min(at.width - crop.left, canvas.width - Math.max(0, at.left)), height: Math.min(at.height - crop.top, canvas.height - Math.max(0, at.top)) }).toBuffer();
  // Fine grain, so smooth backdrops do not show bands once compressed.
  const grain = await sharp({ create: { ...canvas, channels: 3, background: "#808080", noise: { type: "gaussian", mean: 128, sigma: 5 } } }).png({ compressionLevel: 0 }).toBuffer();
  const { data, info } = await sharp(backdrop(look, k, shade))
    .composite([{ input: grain, blend: "soft-light" }, { input: visible, left: Math.max(0, at.left), top: Math.max(0, at.top) }])
    .flatten({ background: "#ffffff" })
    .webp({ quality: 84 })
    .toBuffer({ resolveWithObject: true });
  return { bytes: data, mime: "image/webp", width: info.width, height: info.height };
}
