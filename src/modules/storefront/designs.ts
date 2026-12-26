import { asc, eq, or } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { designs } from "@/db/schema";
import { isLayout, readStyle, type Design, type LayoutKey } from "./catalogue";

/** A row whose layout this release does not have is shown with the starting one, so a shop never breaks. */
export const toDesign = (row: typeof designs.$inferSelect): Design => ({
  key: row.key, layout: layoutOf(row.layout), name: row.name, about: row.about, trades: row.trades, fresh: row.fresh, style: readStyle(row.style),
});
export const layoutOf = (layout: string): LayoutKey => (isLayout(layout) ? layout : "market");

/** What a seller can choose from: everything published, and `current` even if it has been taken out since. */
export const listDesigns = async (tx: Tx, current = "") =>
  (await tx.select().from(designs).where(or(eq(designs.published, true), eq(designs.key, current))).orderBy(asc(designs.sort), asc(designs.name))).map(toDesign);
export const findDesign = async (tx: Tx, key: string) => {
  const [row] = await tx.select().from(designs).where(eq(designs.key, key));
  return row ? { ...toDesign(row), published: row.published } : null;
};
