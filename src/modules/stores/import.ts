import { count, isNull } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { products, stores } from "@/db/schema";
import { readCsv } from "@/lib/csv";
import { SERVICES } from "./kinds";
import { readProductForm, writeProduct, type ProductInput } from "./products";
import { StoreProblem } from "./service";

export const MOST_ROWS = 300;
const MOST_PRODUCTS = 1000;
const known: Record<string, string[]> = {
  name: ["name", "product", "product name", "title"], price: ["price", "amount", "selling price"], was: ["old price", "was", "compare price"],
  section: ["section", "category", "collection"], stock: ["stock", "quantity", "qty", "in stock"], description: ["description", "details"], tags: ["tags"],
};

/** Reads a spreadsheet of products. Either every row is good or nothing is added. */
export function readProductSheet(text: string, decimals: number): { items: ProductInput[] } | { problems: string[] } {
  const [head, ...rows] = readCsv(text);
  if (!head) return { problems: ["That file is empty."] };
  const at = Object.fromEntries(Object.entries(known).map(([key, names]) => [key, head.findIndex((h) => names.includes(h.toLowerCase()))]));
  if (at.name! < 0 || at.price! < 0) return { problems: ["The first row must have column names, with at least Name and Price."] };
  if (!rows.length) return { problems: ["There are no products under the column names."] };
  if (rows.length > MOST_ROWS) return { problems: [`Add up to ${MOST_ROWS} products at a time. This file has ${rows.length}.`] };
  const problems: string[] = [];
  const items: ProductInput[] = [];
  rows.forEach((row, i) => {
    const raw = Object.fromEntries(Object.entries(at).map(([key, n]) => [key, n < 0 ? "" : (row[n] ?? "").replace(/^'(?=[=+\-@])/, "")]));
    // Prices often come out of a spreadsheet with a currency sign.
    for (const key of ["price", "was"]) raw[key] = raw[key]!.replace(/^[^\d-]+/, "");
    const read = readProductForm(raw as Record<string, string>, decimals);
    if ("fields" in read) problems.push(`Row ${i + 2}${raw.name ? `, ${raw.name.slice(0, 40)}` : ""}: ${Object.values(read.fields)[0]}`);
    else items.push(read.input);
  });
  return problems.length ? { problems } : { items };
}

/** Skips anything whose name is already in the shop, so sending the same file twice adds nothing twice. */
export async function addSheet(tx: Tx, who: { storeId: string; personId: string; currency: string }, items: ProductInput[]) {
  const [now] = await tx.select({ n: count() }).from(products).where(isNull(products.deletedAt));
  if (now!.n + items.length > MOST_PRODUCTS) throw new StoreProblem(`A shop can have up to ${MOST_PRODUCTS} products.`);
  const names = new Set((await tx.select({ name: products.name }).from(products).where(isNull(products.deletedAt))).map((p) => p.name.toLowerCase()));
  // A shop that sells services lists services, wherever they are done.
  const [shop] = await tx.select({ category: stores.category }).from(stores);
  const service = shop?.category === SERVICES;
  let added = 0;
  for (const item of items) {
    if (names.has(item.name.toLowerCase())) continue;
    names.add(item.name.toLowerCase());
    await writeProduct(tx, who, null, service ? { ...item, stock: null, serviceAt: "either" } : item);
    added++;
  }
  return { added, skipped: items.length - added };
}
