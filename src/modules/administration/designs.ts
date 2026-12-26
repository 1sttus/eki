import { asc, count, eq } from "drizzle-orm";
import { asAdmin } from "@/db/client";
import { categories, designs, stores } from "@/db/schema";
import { toDesign } from "@/modules/storefront/designs";

/** The whole vault, drafts included, with how many shops wear each design. */
export const readVault = () =>
  asAdmin(async (tx) => {
    const worn = new Map((await tx.select({ key: stores.template, n: count() }).from(stores).groupBy(stores.template)).map((r) => [r.key, r.n]));
    return (await tx.select().from(designs).orderBy(asc(designs.sort), asc(designs.name))).map((d) => ({ ...toDesign(d), published: d.published, sort: d.sort, worn: worn.get(d.key) ?? 0 }));
  });
export const readOne = (key: string) =>
  asAdmin(async (tx) => {
    const [row] = await tx.select().from(designs).where(eq(designs.key, key));
    return row ? { ...toDesign(row), published: row.published, sort: row.sort } : null;
  });
export const readTrades = () => asAdmin((tx) => tx.select({ key: categories.key, name: categories.name }).from(categories).orderBy(asc(categories.sort)));
