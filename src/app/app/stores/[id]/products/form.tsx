"use client";
import Link from "next/link";
import { useActionState } from "react";
import { Submit } from "@/components/submit";
import { Field, Notice } from "@/components/ui";
import { MAX_PHOTO_BYTES, PHOTO_TOO_BIG, shrinkPhoto } from "@/lib/shrink";
import { saveProduct } from "@/modules/stores/actions";
import type { FormState } from "@/modules/stores/form-state";
import type { KindGroup } from "@/modules/stores/kinds";
import { Choices, type Row } from "./choices";

interface Initial { id: string; name: string; description: string; price: string; stock: string; was: string; section: string; kind: string; featured: string; hidden: string; tags: string; options: string[]; rows: Row[] }

export function ProductForm({ storeId, currency, sections, aisles, initial }: { storeId: string; currency: string; sections: string[]; aisles: KindGroup[]; initial?: Initial }) {
  const [state, action] = useActionState<FormState, FormData>(async (previous, form) => {
    const photo = form.get("photo");
    if (photo instanceof File && photo.size) {
      const small = await shrinkPhoto(photo);
      if (small.size > MAX_PHOTO_BYTES) {
        const text = [...form].filter((entry): entry is [string, string] => typeof entry[1] === "string");
        return { error: PHOTO_TOO_BIG, values: Object.fromEntries(text) };
      }
      form.set("photo", small);
    }
    return saveProduct(storeId, initial?.id ?? null, previous, form);
  }, {});
  const v: Partial<Record<string, string>> = state.values ?? (initial ? { name: initial.name, description: initial.description, price: initial.price, stock: initial.stock, was: initial.was, section: initial.section, kind: initial.kind, featured: initial.featured, hidden: initial.hidden, tags: initial.tags } : {});
  const e = state.fields ?? {};
  return (
    <form action={action} className="space-y-5">
      {state.error && <Notice tone="bad">{state.error}</Notice>}
      {state.ok && <Notice tone="good">{state.ok}{!initial && state.photoId && <> <Link className="underline underline-offset-4" href={`/stores/${storeId}/products/${state.id}/photos/${state.photoId}`}>Give its photo a studio look</Link></>}</Notice>}
      <Field label="Product name" name="name" defaultValue={v.name ?? ""} error={e.name} required maxLength={120} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={`Price (${currency})`} name="price" inputMode="decimal" defaultValue={v.price ?? ""} error={e.price} required />
        <Field label="Old price (optional)" name="was" inputMode="decimal" defaultValue={v.was ?? ""} error={e.was} hint="Shown crossed out, with the saving." />
        <Field label="Section (optional)" name="section" list="sections" defaultValue={v.section ?? ""} error={e.section} maxLength={40} autoComplete="off" hint="Groups products in your shop, like: Dresses." />
        <Field label="Where on the EKI market?" name="kind" error={e.kind} hint="EKI picks from the product's name unless you choose.">
          <select id="kind" name="kind" defaultValue={v.kind ?? ""} key={v.kind ?? ""} className="input">
            <option value="">Let EKI choose</option>
            {aisles.map((a) => <optgroup key={a.name} label={a.name}>{a.kinds.map((k) => <option key={k.key} value={k.key}>{k.name}</option>)}</optgroup>)}
          </select>
        </Field>
        <Field label="How many in stock? (optional)" name="stock" inputMode="numeric" defaultValue={v.stock ?? ""} error={e.stock} hint="Leave empty if you make to order, or if you count each size or colour below." />
        {initial && <input type="hidden" name="stockWas" value={initial.stock} />}
      </div>
      <Choices key={JSON.stringify(initial?.rows ?? state.id ?? "")} currency={currency} options={initial?.options ?? []} saved={initial?.rows ?? []} error={e.variants} />
      <Field label="Description (optional)" name="description" error={e.description}>
        <textarea id="description" name="description" rows={3} maxLength={1000} defaultValue={v.description ?? ""} className="input" />
      </Field>
      <Field label="Tags (optional)" name="tags" defaultValue={v.tags ?? ""} error={e.tags} maxLength={400} hint="Other words people search for, with a comma between each, like: party, ankara." />
      <datalist id="sections">{sections.map((s) => <option key={s} value={s} />)}</datalist>
      {!initial && <Field label="Photo (optional)" name="photo" type="file" accept="image/png,image/jpeg,image/webp" hint="A phone photo is fine. The photo studio can give it a clean background afterwards." />}
      <label className="flex min-h-12 items-center gap-3 font-medium"><input type="checkbox" name="featured" defaultChecked={v.featured === "on"} className="h-5 w-5 accent-bronze-deep" />Show this near the top of my shop</label>
      <label className="flex min-h-12 items-center gap-3 font-medium"><input type="checkbox" name="hidden" defaultChecked={v.hidden === "on"} className="h-5 w-5 accent-bronze-deep" />Hide this from my shop for now</label>
      <Submit busy="Saving">{initial ? "Save product" : "Add product"}</Submit>
    </form>
  );
}
