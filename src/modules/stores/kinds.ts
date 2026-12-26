import { asc, eq } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { categories, kinds } from "@/db/schema";

export interface KindGroup { name: string; kinds: { key: string; name: string }[] }

/** The market's kinds of thing under their departments, with the shop's own trade first. */
export async function listKinds(tx: Tx, trade: string): Promise<KindGroup[]> {
  const rows = await tx.select({ key: kinds.key, name: kinds.name, department: categories.key, title: categories.name })
    .from(kinds).innerJoin(categories, eq(categories.key, kinds.department)).orderBy(asc(categories.sort), asc(kinds.sort));
  const groups = [...Map.groupBy(rows, (r) => r.department)].map(([key, found]) => ({ key, name: found[0]!.title, kinds: found.map((k) => ({ key: k.key, name: k.name })) }));
  return [...groups.filter((g) => g.key === trade), ...groups.filter((g) => g.key !== trade)].map(({ name, kinds }) => ({ name, kinds }));
}
