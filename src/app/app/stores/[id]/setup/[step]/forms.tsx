"use client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Field, Notice, Weave } from "@/components/ui";
import { Submit } from "@/components/submit";
import { contrast } from "@/lib/color";
import { templates } from "@/modules/storefront/catalogue";
import { checkAddress, saveAddress, saveBusiness, saveCategory, saveLook, saveTemplate, setPublished, startStore, uploadLogo, type FormState } from "@/modules/stores/actions";
import { suggestSlug } from "@/modules/stores/slug";
import { MAX_PHOTO_BYTES, PHOTO_TOO_BIG, shrinkPhoto } from "@/lib/shrink";

type Option = { key: string; name: string };
const none: FormState = {};
const Problem = ({ state }: { state: FormState }) => (state.error ? <Notice tone="bad">{state.error}</Notice> : null);

function Choice({ name, value, label, checked }: { name: string; value: string; label: string; checked?: boolean }) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-md border-2 border-line px-4 py-2 font-semibold hover:border-ink has-checked:border-indigo has-checked:bg-sheet has-focus-visible:outline-3 has-focus-visible:outline-indigo">
      <input type="radio" name={name} value={value} defaultChecked={checked} required className="h-5 w-5 accent-indigo" />
      {label}
    </label>
  );
}
const Categories = ({ categories, chosen }: { categories: Option[]; chosen?: string }) => (
  <fieldset>
    <legend className="sr-only">Category</legend>
    <div className="grid gap-3 sm:grid-cols-2">
      {categories.map((c) => <Choice key={c.key} name="category" value={c.key} label={c.name} checked={c.key === chosen} />)}
    </div>
  </fieldset>
);

export function StartForm({ categories, countries, name }: { name: string; categories: Option[]; countries: { code: string; name: string }[] }) {
  const [state, action] = useActionState(startStore, none);
  return (
    <form action={action} className="space-y-6">
      <Problem state={state} />
      <input type="hidden" name="name" value={name} />
      <Categories categories={categories} chosen={state.values?.category} />
      {countries.length > 1 ? (
        <Field label="Where is your shop?" name="country"><select id="country" name="country" className="input">{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></Field>
      ) : (
        <input type="hidden" name="country" value={countries[0]?.code} />
      )}
      <Submit busy="Starting your shop">Continue</Submit>
    </form>
  );
}

export function CategoryForm({ id, categories, chosen, cta }: { id: string; categories: Option[]; chosen: string; cta: string }) {
  const [state, action] = useActionState(saveCategory.bind(null, id), none);
  return <form action={action} className="space-y-6"><Problem state={state} /><Categories categories={categories} chosen={chosen} /><Submit busy="Saving">{cta}</Submit></form>;
}

export function BusinessForm({ id, initial, regionLabel, dialCode, cta }: { id: string; initial: Record<string, string>; regionLabel: string; dialCode: string; cta: string }) {
  const [state, action] = useActionState(saveBusiness.bind(null, id), none);
  const v = state.values ?? initial;
  const e = state.fields ?? {};
  return (
    <form action={action} className="space-y-5">
      <Problem state={state} />
      <Field label="Shop name" name="name" defaultValue={v.name} error={e.name} maxLength={60} required autoComplete="organization" />
      <Field label="What makes it worth visiting?" name="description" error={e.description} hint="Two or three sentences. Shown on your shop page.">
        <textarea id="description" name="description" rows={4} maxLength={500} defaultValue={v.description} className="input" />
      </Field>
      <Field label="Phone or WhatsApp" name="phone" type="tel" defaultValue={v.phone} error={e.phone} placeholder={`${dialCode} 803 123 4567`} autoComplete="tel" hint="Customers will see this on your shop page." />
      <Field label="Business email (optional)" name="email" type="email" defaultValue={v.email} error={e.email} autoComplete="email" hint="Also shown to customers." />
      <Field label="Address (optional)" name="address" defaultValue={v.address} error={e.address} autoComplete="street-address" hint="Shown on your shop page. Leave it empty if you work from home." />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Town or city" name="city" defaultValue={v.city} error={e.city} autoComplete="address-level2" />
        <Field label={regionLabel} name="region" defaultValue={v.region} error={e.region} autoComplete="address-level1" />
      </div>
      <Submit busy="Saving">{cta}</Submit>
    </form>
  );
}

export function AddressForm({ id, base, shopName, current, open, cta }: { id: string; base: string; shopName: string; current: string | null; open: boolean; cta: string }) {
  const [state, action] = useActionState(saveAddress.bind(null, id), none);
  const [slug, setSlug] = useState(current ?? suggestSlug(shopName));
  const [result, setResult] = useState<{ slug: string; ok: boolean; message: string } | null>(null);
  useEffect(() => {
    if (!slug || slug === current) return;
    let stale = false;
    const timer = setTimeout(async () => {
      try {
        const answer = await checkAddress(id, slug);
        if (!stale) setResult({ slug, ...answer });
      } catch { /* The save checks again, so a failed look-up here costs nothing. */ }
    }, 350);
    return () => { stale = true; clearTimeout(timer); };
  }, [slug, id, current]);
  const shown = result?.slug === slug ? result : null;
  return (
    <form action={action} className="space-y-6">
      <Problem state={state} />
      <div>
        <label htmlFor="slug" className="mb-1.5 block font-semibold">Your shop&apos;s address</label>
        <div className="flex items-stretch rounded-md border-2 border-line focus-within:border-indigo">
          <input id="slug" name="slug" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[\s_]+/g, "-"))} className="min-h-14 min-w-0 flex-1 rounded-l-md px-3.5 text-right font-display text-xl font-semibold focus:outline-none" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={40} required aria-describedby="slug-status" />
          <span className="flex items-center rounded-r-md bg-sheet px-3.5 font-display text-xl text-soft">.{base}</span>
        </div>
        <p id="slug-status" aria-live="polite" className={`mt-2 min-h-7 font-semibold ${shown?.ok ? "text-leaf" : "text-red"}`}>
          {slug === current ? <span className="text-soft">This is your address now.</span> : shown?.message}
        </p>
      </div>
      {open && <Notice tone="plain">If you change this, the old address keeps sending customers to the new one for 90 days.</Notice>}
      <Submit busy="Saving">{cta}</Submit>
    </form>
  );
}

/** A small drawing of each layout, in the shop's colour. */
function Sketch({ layout, color }: { layout: string; color: string }) {
  const block = <Weave color={color} scale={0.35} className="h-full w-full" />;
  return (
    <div aria-hidden className="h-44 overflow-hidden border-b-2 border-line bg-white p-3">
      {layout === "atelier" && <div className="flex h-full flex-col gap-2"><div className="h-24">{block}</div><div className="h-3 w-2/3 bg-ink" /><div className="grid flex-1 grid-cols-[2fr_1fr] gap-2"><div>{block}</div><div className="mt-3">{block}</div></div></div>}
      {layout === "counter" && <div className="space-y-2.5"><div className="h-9">{block}</div>{[70, 48, 62, 55, 40].map((w) => <div key={w} className="flex items-end gap-2"><div className="h-2.5 bg-ink" style={{ width: `${w}%` }} /><div className="flex-1 border-b-2 border-dotted border-soft" /><div className="h-2.5 w-7" style={{ background: color }} /></div>)}</div>}
      {layout === "aisle" && <div className="space-y-2"><div className="h-4" style={{ background: color }} /><div className="grid grid-cols-3 gap-2">{Array.from({ length: 6 }, (_, i) => <div key={i}><div className="h-10">{block}</div><div className="mt-1 h-1.5 w-3/4 bg-ink" /></div>)}</div></div>}
    </div>
  );
}

export function TemplateForm({ id, chosen, color, cta }: { id: string; chosen: string; color: string; cta: string }) {
  const [state, action] = useActionState(saveTemplate.bind(null, id), none);
  return (
    <form action={action} className="space-y-6">
      <Problem state={state} />
      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="sr-only">Design</legend>
        {templates.map((t) => (
          <label key={t.key} className="cursor-pointer overflow-hidden rounded-lg border-2 border-line hover:border-ink has-checked:border-indigo has-checked:bg-sheet has-focus-visible:outline-3 has-focus-visible:outline-indigo">
            <Sketch layout={t.key} color={color} />
            <span className="block p-4">
              <span className="flex items-center gap-2.5 font-display text-xl font-bold"><input type="radio" name="template" value={t.key} defaultChecked={t.key === chosen} className="h-5 w-5 accent-indigo" />{t.name}</span>
              <span className="mt-1.5 block text-[15px] leading-snug text-soft">{t.text}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <Submit busy="Saving">{cta}</Submit>
    </form>
  );
}

export function LookForm({ id, initial, logoId, shopName, cta }: { id: string; initial: { color: string; headline: string }; logoId: string | null; shopName: string; cta: string }) {
  const [state, action] = useActionState(saveLook.bind(null, id), none);
  const [color, setColor] = useState(initial.color);
  const [logo, setLogo] = useState(logoId);
  const [message, setMessage] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const [uploading, start] = useTransition();
  const picker = useRef<HTMLInputElement>(null);
  const upload = (file: File) =>
    start(async () => {
      const data = new FormData();
      try {
        const small = await shrinkPhoto(file);
        if (small.size > MAX_PHOTO_BYTES) return setMessage({ tone: "bad", text: PHOTO_TOO_BIG });
        data.set("logo", small);
        const result = await uploadLogo(id, data);
        if (result.error) return setMessage({ tone: "bad", text: result.error });
        setLogo(result.logoId!);
        if (result.color) setColor(result.color);
        setMessage({ tone: "good", text: result.color ? "Logo saved. We picked this colour from it." : "Logo saved." });
      } catch {
        setMessage({ tone: "bad", text: "The upload did not finish. Check your connection and try again." });
      }
    });
  return (
    <form action={action} className="space-y-7">
      <Problem state={state} />
      <div className="overflow-hidden rounded-lg border-2 border-line">
        <Weave color={color} className="h-24" />
        <div className="flex items-center gap-4 p-4">
          {logo && <img src={`/stores/${id}/media/${logo}`} alt="Your logo" className="h-14 w-14 rounded-md object-contain" />}
          <p className="min-w-0 truncate font-display text-2xl font-bold">{shopName}</p>
        </div>
      </div>
      <div>
        <p className="mb-1.5 font-semibold">Logo (optional)</p>
        <input ref={picker} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Logo file" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }} />
        <button type="button" className="btn-quiet" disabled={uploading} onClick={() => picker.current?.click()}>{uploading ? "Uploading" : logo ? "Change logo" : "Upload a logo"}</button>
        {message && <div className="mt-3"><Notice tone={message.tone}>{message.text}</Notice></div>}
      </div>
      <Field label="Your colour" name="color" error={state.fields?.color} hint={contrast(color, "#FFFFFF") < 4.5 ? "This one is light, so text in it will be darkened to stay readable." : undefined}>
        <input id="color" name="color" type="color" value={color} onChange={(e) => setColor(e.target.value.toUpperCase())} className="block h-14 w-28 rounded-md border-2 border-line bg-white p-1" />
      </Field>
      <Field label="Headline (optional)" name="headline" defaultValue={state.values?.headline ?? initial.headline} error={state.fields?.headline} maxLength={90} hint="The first line visitors read, like: Ankara cut to fit, ready in five days." />
      <Submit busy="Saving">{cta}</Submit>
    </form>
  );
}

export function PublishForm({ id, open, label, className }: { id: string; open: boolean; label: string; className?: string }) {
  const [state, action] = useActionState(async () => setPublished(id, open), none);
  return <form action={action} className="space-y-4"><Problem state={state} /><Submit className={className} busy={open ? "Opening" : "Closing"}>{label}</Submit></form>;
}
