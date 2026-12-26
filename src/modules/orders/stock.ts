import { and, asc, eq, gte, inArray, isNull, or, sql } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { notices, orderLines, products, productVariants, stockMoves, storeSettings } from "@/db/schema";

export class OutOfStock extends Error {}
type Line = Pick<typeof orderLines.$inferSelect, "productId" | "variantId" | "name" | "choices" | "quantity">;

/** Everyone locks products in the same order, so two orders for the same things wait for each other and never jam. */
export const lockProducts = (tx: Tx, ids: string[]) =>
  tx.select({ id: products.id }).from(products).where(inArray(products.id, ids)).orderBy(asc(products.id)).for("update");

/** Takes an order's goods out of stock, or none of them. Goods made to order have no count to change. */
export async function takeStock(tx: Tx, storeId: string, orderId: string, lines: Line[]) {
  await lockProducts(tx, lines.map((l) => l.productId));
  const [settings] = await tx.select({ low: storeSettings.lowStock }).from(storeSettings);
  for (const l of lines) {
    const table = l.variantId ? productVariants : products;
    const [row] = await tx
      .update(table)
      .set({ stock: sql`${table.stock} - ${l.quantity}` })
      .where(and(eq(table.id, l.variantId ?? l.productId), or(isNull(table.stock), gte(table.stock, l.quantity))))
      .returning({ stock: table.stock });
    const name = l.choices ? `${l.name} (${l.choices})` : l.name;
    if (!row) throw new OutOfStock(`There is not enough ${name} left for this order.`);
    if (row.stock === null) continue;
    await tx.insert(stockMoves).values({ storeId, productId: l.productId, variantId: l.variantId, why: "order", change: -l.quantity, after: row.stock, orderId });
    const low = settings?.low ?? 0;
    if (row.stock <= low && row.stock + l.quantity > low)
      await tx.insert(notices).values({ storeId, kind: "stock", text: row.stock === 0 ? `${name} is sold out` : `Only ${row.stock} left of ${name}`, productId: l.productId });
  }
}

/** What an order still holds back from the count: taken out, less anything put back since. Made-to-order goods have nothing to return. */
export async function goodsOut(tx: Tx, orderId: string): Promise<Line[]> {
  const total = sql<string>`sum(${stockMoves.change})`;
  const rows = await tx.select({ productId: stockMoves.productId, variantId: stockMoves.variantId, total }).from(stockMoves)
    .where(eq(stockMoves.orderId, orderId)).groupBy(stockMoves.productId, stockMoves.variantId).having(sql`${total} < 0`);
  return rows.map((r) => ({ productId: r.productId, variantId: r.variantId, name: "", choices: "", quantity: -Number(r.total) }));
}

export async function returnStock(tx: Tx, storeId: string, orderId: string, lines: Line[], actorId: string | null = null) {
  await lockProducts(tx, lines.map((l) => l.productId));
  for (const l of lines) {
    const table = l.variantId ? productVariants : products;
    const [row] = await tx.update(table).set({ stock: sql`${table.stock} + ${l.quantity}` }).where(eq(table.id, l.variantId ?? l.productId)).returning({ stock: table.stock });
    if (row && row.stock !== null)
      await tx.insert(stockMoves).values({ storeId, productId: l.productId, variantId: l.variantId, why: "returned", change: l.quantity, after: row.stock, orderId, actorId });
  }
}
