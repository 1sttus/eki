const id = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const item = `${id}(?:\\.${id})?~[1-9]\\d?`;
/** A bag as it travels in a link: product or product.variant, then how many. Nothing else is let through. */
export const bagPattern = `${item}(?:,${item}){0,49}`;
const whole = new RegExp(`^${bagPattern}$`);

export const writeBag = (lines: [id: string, quantity: number][]) => lines.map(([id, n]) => `${id}~${n}`).join(",");
export function readBag(text: unknown): Record<string, number> | null {
  if (typeof text !== "string" || !whole.test(text)) return null;
  return Object.fromEntries(text.split(",").map((part) => { const [id, n] = part.split("~"); return [id!, Number(n)]; }));
}
