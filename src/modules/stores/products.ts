import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import type { Tx } from "@/db/client";
import { products, productVariants, stockMoves } from "@/db/schema";
import { parseMoney } from "@/lib/money";
import { lockProducts } from "@/modules/orders/stock";
import type { ServiceAt } from "@/modules/orders/ways";
import { fieldErrors, text } from "./form-state";
import { ownName } from "./kinds";
import { StoreProblem } from "./service";

export const MOST_CHOICES = 60;
const clean = (v: string) => v.normalize("NFC").replace(/\s+/g, " ").trim();
const whole = z.string().trim().regex(/^\d{0,7}$/, "Enter a whole number, or leave it empty.");

/** `stockWas` is the number the seller was looking at. If they did not change it, sales made meanwhile stand. */
interface Stock { stock: number | null; stockWas?: number | null }
export interface ProductInput extends Stock {
  name: string; description: string; priceMinor: number; wasPriceMinor: number | null; section: string; kind?: string | null; ownKind?: string; serviceAt?: ServiceAt | null; featured: boolean; hidden: boolean; tags: string[];
  options: string[]; variants: (Stock & { choices: string[]; priceMinor: number | null })[];
}

const shape = z.object({
  name: text(120, "Use 120 characters or fewer.").min(1, "Enter the product's name."),
  description: text(1000, "Use 1,000 characters or fewer.").default(""),
  price: z.string(),
  was: z.string().default(""),
  section: text(40, "Use 40 characters or fewer.").default("").transform(clean),
  kind: z.string().max(40).default(""),
  ownKind: z.string().max(200).default(""),
  what: z.enum(["goods", "service"]).default("goods"),
  serviceAt: z.enum(["either", "shop", "customer", "online"]).default("either"),
  tags: text(400, "Use fewer tags.").default("").transform((v) => [...new Set(v.split(",").map((t) => clean(t).toLowerCase()).filter(Boolean))])
    .pipe(z.array(z.string().max(30, "Keep each tag to 30 characters.")).max(15, "Use up to 15 tags.")),
  featured: z.literal("on").optional(),
  hidden: z.literal("on").optional(),
  stock: whole.default(""),
  stockWas: whole.optional(),
  variants: z.string().max(20_000).optional(),
});
const variantShape = z.object({
  options: z.array(z.string().transform(clean).pipe(z.string().min(1).max(30))).max(2),
  rows: z.array(z.object({ choices: z.array(z.string().transform(clean).pipe(z.string().min(1).max(40))), price: z.string().max(20), stock: whole, stockWas: whole.optional() })).max(MOST_CHOICES),
});
const count = (v: string) => (v === "" ? null : Number(v));

export function readProductForm(raw: Record<string, string>, decimals: number): { input: ProductInput } | { fields: Record<string, string> } {
  const parsed = shape.safeParse(raw);
  if (!parsed.success) return { fields: fieldErrors(parsed.error) };
  const v = parsed.data;
  const service = v.what === "service";
  const named = v.kind === "own" ? ownName.safeParse(v.ownKind) : null;
  if (named && !named.success) return { fields: { ownKind: named.error.issues[0]!.message } };
  const priceMinor = parseMoney(v.price, decimals);
  if (priceMinor === null) return { fields: { price: "Enter a price in numbers, like 4500." } };
  const wasPriceMinor = v.was.trim() ? parseMoney(v.was, decimals) : null;
  if (v.was.trim() && (wasPriceMinor === null || wasPriceMinor <= priceMinor)) return { fields: { was: "The old price must be higher than the price now." } };
  let options: string[] = [];
  let variants: ProductInput["variants"] = [];
  if (v.variants) {
    let json: unknown;
    try { json = JSON.parse(v.variants); } catch { json = null; }
    const read = variantShape.safeParse(json);
    if (!read.success) return { fields: { variants: `Check the choices. Each needs a name, and stock is a whole number or empty. There can be up to ${MOST_CHOICES}.` } };
    ({ options } = read.data);
    if (options.length && !read.data.rows.length) return { fields: { variants: "Add at least one choice, like Small, or take the choices away." } };
    if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) return { fields: { variants: "Give the two choices different names." } };
    const seen = new Set<string>();
    for (const row of read.data.rows) {
      const price = row.price.trim() ? parseMoney(row.price, decimals) : null;
      const key = row.choices.join("\n").toLowerCase();
      if (row.choices.length !== options.length || seen.has(key)) return { fields: { variants: "Two of the choices are the same. Give each its own name." } };
      if (row.price.trim() && price === null) return { fields: { variants: `Enter the price for ${row.choices.join(", ")} in numbers, like 4500.` } };
      seen.add(key);
      variants.push({ choices: row.choices, priceMinor: price === priceMinor ? null : price, stock: service ? null : count(row.stock), stockWas: service || row.stockWas === undefined ? undefined : count(row.stockWas) });
    }
    if (!options.length) variants = [];
  }
  return {
    input: {
      name: v.name, description: v.description, priceMinor, wasPriceMinor, section: v.section, kind: named ? null : v.kind || null, ownKind: named?.data ?? "", serviceAt: service ? v.serviceAt : null, featured: v.featured === "on", hidden: v.hidden === "on", tags: v.tags,
      stock: service ? null : count(v.stock), stockWas: service || v.stockWas === undefined ? undefined : count(v.stockWas), options, variants,
    },
  };
}

interface Who { storeId: string; personId: string }
const noteMove = (tx: Tx, who: Who, productId: string, variantId: string | null, from: number | null, to: number | null) =>
  to === null || from === to ? null : tx.insert(stockMoves).values({ storeId: who.storeId, productId, variantId, why: "set", change: to - (from ?? 0), after: to, actorId: who.personId });

/** Adds or changes a product with its sizes and colours. Old orders keep pointing at choices that are taken away. */
export async function writeProduct(tx: Tx, who: Who & { currency: string }, productId: string | null, input: ProductInput) {
  const { variants, stock, stockWas, ...row } = input;
  const id = productId ?? crypto.randomUUID();
  let before: number | null = null;
  if (productId) {
    await lockProducts(tx, [id]);
    const [now] = await tx.select({ stock: products.stock }).from(products).where(and(eq(products.id, id), isNull(products.deletedAt)));
    if (!now) throw new StoreProblem("That product no longer exists.");
    before = now.stock;
    // Goods that become a service stop being counted, each size first and then the product.
    if (input.serviceAt) await tx.update(productVariants).set({ stock: null }).where(eq(productVariants.productId, id));
    await tx.update(products).set({ ...row, ...(input.serviceAt ? { stock: null } : {}), updatedAt: sql`now()` }).where(eq(products.id, id));
  } else await tx.insert(products).values({ id, storeId: who.storeId, currency: who.currency, ...row, stock: variants.length ? null : stock });

  const held = productId ? await tx.select().from(productVariants).where(and(eq(productVariants.productId, id), isNull(productVariants.removedAt))) : [];
  const keep = new Set<string>();
  // Taken away first, so a choice can be renamed to one that has just gone.
  for (const v of variants) { const same = held.find((h) => h.choices.join("\n") === v.choices.join("\n")); if (same) keep.add(same.id); }
  for (const h of held) if (!keep.has(h.id)) await tx.update(productVariants).set({ removedAt: sql`now()` }).where(eq(productVariants.id, h.id));
  for (const [sort, v] of variants.entries()) {
    const same = held.find((h) => keep.has(h.id) && h.choices.join("\n") === v.choices.join("\n"));
    if (!same) {
      const variantId = crypto.randomUUID();
      await tx.insert(productVariants).values({ id: variantId, storeId: who.storeId, productId: id, choices: v.choices, priceMinor: v.priceMinor, stock: v.stock, sort });
      if (productId) await noteMove(tx, who, id, variantId, null, v.stock);
      continue;
    }
    const next = v.stockWas !== undefined && v.stockWas === v.stock ? same.stock : v.stock;
    await tx.update(productVariants).set({ priceMinor: v.priceMinor, sort, stock: next }).where(eq(productVariants.id, same.id));
    await noteMove(tx, who, id, same.id, same.stock, next);
  }
  if (productId && !variants.length && !(stockWas !== undefined && stockWas === stock)) {
    await tx.update(products).set({ stock }).where(eq(products.id, id));
    if (!held.length) await noteMove(tx, who, id, null, before, stock);
  }
  return id;
}

/** Sets counted stock. Each entry says what the person was looking at, so a sale made meanwhile is not lost. */
export async function setStock(tx: Tx, who: Who, changes: { product: string; variant: string | null; from: number | null; to: number | null }[]) {
  await lockProducts(tx, changes.map((c) => c.product));
  let clashes = 0;
  for (const c of changes) {
    const table = c.variant ? productVariants : products;
    const [now] = await tx.select({ stock: table.stock }).from(table).where(and(eq(table.id, c.variant ?? c.product), ...(c.variant ? [eq(productVariants.productId, c.product)] : [])));
    if (!now) continue;
    if (now.stock !== c.from) { clashes++; continue; }
    await tx.update(table).set({ stock: c.to }).where(eq(table.id, c.variant ?? c.product));
    await noteMove(tx, who, c.product, c.variant, now.stock, c.to);
  }
  return clashes;
}
