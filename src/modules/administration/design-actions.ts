"use server";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { asAdmin } from "@/db/client";
import { auditLog, categories, designs } from "@/db/schema";
import { requireAdmin } from "@/modules/accounts/session";
import { isLayout, readStyle, START } from "@/modules/storefront/catalogue";
import { fieldErrors, type FormState } from "@/modules/stores/form-state";

const shape = z.object({
  name: z.string().trim().min(2, "Give it a name.").max(30, "Use 30 characters or fewer."),
  about: z.string().trim().min(10, "Say how it looks and who it is for.").max(160, "Use 160 characters or fewer."),
  layout: z.string().refine(isLayout, "Choose a layout."),
  sort: z.coerce.number("Enter a whole number.").int("Enter a whole number.").min(1, "Use 1 or more.").max(999, "Use 999 or less."),
});

/** Adds a design to the vault, or changes one. Shops wearing it change with it. */
export async function saveVaultDesign(key: string | null, _: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = shape.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fields: fieldErrors(parsed.error) };
  const style = readStyle({ letters: form.get("letters"), corners: form.get("corners"), page: form.get("own-page") ? form.get("page") : null });
  const published = form.get("published") === "on";
  if (key === START && !published) return { error: "New shops open in this design, so it has to stay published." };
  const slug = parsed.data.name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 26);
  if (!key && slug.length < 2) return { fields: { name: "Use at least two letters or numbers." } };
  const done = await asAdmin(async (tx) => {
    const real = (await tx.select({ key: categories.key }).from(categories)).map((c) => c.key);
    const values = { ...parsed.data, ...(key === START ? { sort: 0 } : {}), style: style as Record<string, string>, published, fresh: form.get("fresh") === "on", trades: form.getAll("trades").map(String).filter((t) => real.includes(t)) };
    const [row] = key
      ? await tx.update(designs).set({ ...values, updatedAt: sql`now()` }).where(eq(designs.key, key)).returning({ key: designs.key })
      : await tx.insert(designs).values({ key: slug, ...values }).onConflictDoNothing().returning({ key: designs.key });
    if (row) await tx.insert(auditLog).values({ actorId: admin.id, actorKind: "admin", action: key ? "design.changed" : "design.added", details: { design: values.name, status: published ? "published" : "not published" } });
    return row;
  });
  if (!done) return key ? { error: "That design no longer exists." } : { fields: { name: "There is already a design with this name." } };
  revalidatePath("/", "layout");
  if (!key) redirect(`/designs/${done.key}?added=1`);
  return { ok: published ? "Saved. Sellers can choose it now." : "Saved. Sellers cannot see it until you publish it." };
}
