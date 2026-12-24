"use client";
import { useActionState } from "react";
import { Submit } from "@/components/submit";
import { Field, Notice } from "@/components/ui";
import { MAX_PHOTO_BYTES, PHOTO_TOO_BIG, shrinkPhoto } from "@/lib/shrink";
import { saveProduct, type FormState } from "@/modules/stores/actions";

interface Initial { id: string; name: string; description: string; price: string; stock: string; photo: string | null }

export function ProductForm({ storeId, currency, initial }: { storeId: string; currency: string; initial?: Initial }) {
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
  const v: Partial<Record<string, string | null>> = state.values ?? (initial ? { ...initial } : {});
  const e = state.fields ?? {};
  return (
    <form action={action} className="space-y-5">
      {state.error && <Notice tone="bad">{state.error}</Notice>}
      {state.ok && <Notice tone="good">{state.ok}</Notice>}
      <Field label="Product name" name="name" defaultValue={v.name ?? ""} error={e.name} required maxLength={120} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={`Price (${currency})`} name="price" inputMode="decimal" defaultValue={v.price ?? ""} error={e.price} required />
        <Field label="How many in stock? (optional)" name="stock" inputMode="numeric" defaultValue={v.stock ?? ""} error={e.stock} hint="Leave empty if you make to order." />
      </div>
      <Field label="Description (optional)" name="description" error={e.description}>
        <textarea id="description" name="description" rows={3} maxLength={1000} defaultValue={v.description ?? ""} className="input" />
      </Field>
      <Field label={initial?.photo ? "Replace photo (optional)" : "Photo (optional)"} name="photo" type="file" accept="image/png,image/jpeg,image/webp" hint="JPG, PNG or WebP." />
      <Submit busy="Saving">{initial ? "Save product" : "Add product"}</Submit>
    </form>
  );
}
