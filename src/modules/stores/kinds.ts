import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import type { Tx } from "@/db/client";
import { categories, kinds } from "@/db/schema";

export const SERVICES = "services", OTHER = "other";
export interface KindGroup { name: string; service: boolean; kinds: { key: string; name: string }[] }

/** The market's kinds of thing under their departments, with the shop's own trade first. */
export async function listKinds(tx: Tx, trade: string): Promise<KindGroup[]> {
  const rows = await tx.select({ key: kinds.key, name: kinds.name, department: categories.key, title: categories.name })
    .from(kinds).innerJoin(categories, eq(categories.key, kinds.department)).orderBy(asc(categories.sort), asc(kinds.sort));
  const groups = [...Map.groupBy(rows, (r) => r.department)].map(([key, found]) => ({ key, name: found[0]!.title, service: key === SERVICES, kinds: found.map((k) => ({ key: k.key, name: k.name })) }));
  return [...groups.filter((g) => g.key === trade), ...groups.filter((g) => g.key !== trade)].map(({ name, service, kinds }) => ({ name, service, kinds }));
}

export const OWN_NAME = 30;
/** A category in a seller's own words. It shows on the market, so it is a plain name: letters, numbers and a little punctuation. */
export const ownName = z.string().transform((v) => { const name = v.normalize("NFC").replace(/\s+/g, " ").trim(); return name.charAt(0).toUpperCase() + name.slice(1); })
  .pipe(z.string().min(3, "Give it a name, like: Pet supplies.").max(OWN_NAME, `Use ${OWN_NAME} characters or fewer.`)
    .regex(/^(?=.*\p{L}.*\p{L})[\p{L}\p{N}][\p{L}\p{M}\p{N} &'’/+-]*$/u, "Use letters and numbers only, like: Pet supplies."));
