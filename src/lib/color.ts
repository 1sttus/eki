type Rgb = [number, number, number];

export const parseHex = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const toHex = (rgb: number[]) =>
  "#" + rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("").toUpperCase();

const luminance = (hex: string) => {
  const [r, g, b] = parseHex(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/** Colours a shop page can use safely, whatever the owner picked. */
export function shopColors(color: string) {
  let strong = color;
  while (contrast(strong, "#FFFFFF") < 4.6) strong = toHex(parseHex(strong).map((v) => v * 0.92));
  const tint = toHex(parseHex(color).map((v) => v + (255 - v) * 0.9));
  return { color, strong, tint, onColor: contrast(color, "#FFFFFF") >= 4.5 ? "#FFFFFF" : "#0E1240" };
}

/** The most used strong colour in raw RGB pixels, or null for a grey or black and white image. */
export function dominantColor(pixels: Uint8Array): string | null {
  const buckets = new Map<number, { n: number; sum: Rgb }>();
  for (let i = 0; i + 2 < pixels.length; i += 3) {
    const [r, g, b] = [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max < 40 || (max - min) / max < 0.3) continue;
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const bucket = buckets.get(key) ?? { n: 0, sum: [0, 0, 0] as Rgb };
    bucket.n++;
    bucket.sum[0] += r;
    bucket.sum[1] += g;
    bucket.sum[2] += b;
    buckets.set(key, bucket);
  }
  const best = [...buckets.values()].sort((a, b) => b.n - a.n)[0];
  return best ? toHex(best.sum.map((v) => v / best.n)) : null;
}
