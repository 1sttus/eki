"use client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Field, Notice } from "@/components/ui";
import { Submit } from "@/components/submit";
import { contrast, shopColors } from "@/lib/color";
import { useTyped } from "@/components/typed";
import { Captions } from "@/modules/storefront/caption-picker";
import { suits, type Design } from "@/modules/storefront/catalogue";
import { New, Shot } from "@/modules/storefront/vault";
import { checkAddress, saveAddress, saveBusiness, saveCategory, saveLook, saveTemplate, setPublished, startStore, uploadLogo, type FormState } from "@/modules/stores/actions";
import { suggestSlug } from "@/modules/stores/slug";
import { MAX_PHOTO_BYTES, PHOTO_TOO_BIG, shrinkPhoto } from "@/lib/shrink";

type Option = { key: string; name: string };
const none: FormState = {};
const Problem = ({ state }: { state: FormState }) => (state.error ? <Notice tone="bad">{state.error}</Notice> : null);

function Choice({ name, value, label, checked }: { name: string; value: string; label: string; checked?: boolean }) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center gap-3 border-2 border-line px-4 py-2 font-semibold hover:border-ink has-checked:border-market-deep has-checked:bg-sheet has-focus-visible:outline-3 has-focus-visible:outline-market-deep">
      <input type="radio" name={name} value={value} defaultChecked={checked} required className="h-5 w-5 accent-market-deep" />
      {label}
    </label>
  );
}
const SERVICES = "services";
/** Goods or a service first, then which. A service shop says what it does, so that booking suits it from the start. */
function Categories({ categories, services, chosen, own, main }: { categories: Option[]; services: Option[]; chosen?: string; own?: string; main?: string | null }) {
  const [other, setOther] = useState(chosen === "other");
  const [sells, setSells] = useState(chosen ? (chosen === SERVICES ? "service" : "goods") : "");
  const ask = useRef<HTMLFieldSetElement>(null);
  // On a slow phone the choice can be made before the page has finished loading. It counts all the same.
  useEffect(() => { const early = ask.current?.querySelector<HTMLInputElement>("input:checked")?.value; if (early) setSells(early); }, []);
  return (
  <div className="space-y-7">
  <fieldset ref={ask}>
    <legend className="mb-3 font-display text-xl font-semibold">What is your shop for?</legend>
    <div className="grid gap-3 sm:grid-cols-2">
      {([["goods", "I sell goods", "Clothes, food, phones, anything people take home."], ["service", "I offer a service", "Barbing, make-up, design, video, photos, repairs and more."]] as const).map(([value, title, text]) => (
        <label key={value} className="flex cursor-pointer items-start gap-3 border-2 border-line px-4 py-4 hover:border-ink has-checked:border-market-deep has-checked:bg-sheet has-focus-visible:outline-3 has-focus-visible:outline-market-deep">
          <input type="radio" name="sells" value={value} defaultChecked={sells === value} onChange={() => setSells(value)} required className="mt-1 h-5 w-5 shrink-0 accent-market-deep" />
          <span><span className="block text-lg font-semibold">{title}</span><span className="block text-[15px] leading-snug text-soft">{text}</span></span>
        </label>
      ))}
    </div>
  </fieldset>
  {sells === "service" && (
    <fieldset>
      <legend className="mb-1 font-display text-xl font-semibold">What do you do most?</legend>
      <p className="mb-3 text-soft">You can add other services later.</p>
      <input type="hidden" name="category" value={SERVICES} />
      <div className="grid gap-3 sm:grid-cols-2">
        {services.map((s) => <Choice key={s.key} name="mainKind" value={s.key} label={s.name} checked={s.key === main} />)}
        <Choice name="mainKind" value="" label="Something else" checked={chosen === SERVICES && !main} />
      </div>
    </fieldset>
  )}
  {sells === "goods" && <fieldset onChange={(e) => { const t = e.target as unknown as HTMLInputElement; if (t.name === "category") setOther(t.value === "other"); }}>
    <legend className="mb-3 font-display text-xl font-semibold">What do you sell?</legend>
    <div className="grid gap-3 sm:grid-cols-2">
      {categories.filter((c) => c.key !== SERVICES).map((c) => <Choice key={c.key} name="category" value={c.key} label={c.key === "other" ? "Something else" : c.name} checked={c.key === chosen} />)}
    </div>
    {other && <div className="mt-5"><Field label="What do you sell?" name="ownTrade" defaultValue={own ?? ""} maxLength={30} required autoComplete="off" hint="In a few words, like: Pet supplies. It becomes your category on the èki market." /></div>}
  </fieldset>}
  </div>
  );
}

export function StartForm({ categories, services, countries, name }: { services: Option[]; name: string; categories: Option[]; countries: { code: string; name: string }[] }) {
  const [state, action] = useActionState(startStore, none);
  return (
    <form action={action} className="space-y-6">
      <Problem state={state} />
      <input type="hidden" name="name" value={name} />
      <Categories key={state.values ? `${state.values.category} ${state.values.mainKind} ${state.values.ownTrade} ${state.error}` : ""} categories={categories} services={services} chosen={state.values?.category} own={state.values?.ownTrade} main={state.values?.mainKind} />
      {countries.length > 1 ? (
        <Field label="Where is your shop?" name="country"><select id="country" name="country" className="input">{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></Field>
      ) : (
        <input type="hidden" name="country" value={countries[0]?.code} />
      )}
      <Submit busy="Starting your shop">Continue</Submit>
    </form>
  );
}

export function CategoryForm({ id, categories, services, chosen, own, main, cta }: { services: Option[]; main: string | null; own: string; id: string; categories: Option[]; chosen: string; cta: string }) {
  const [state, action] = useActionState(saveCategory.bind(null, id), none);
  return <form action={action} className="space-y-6"><Problem state={state} /><Categories key={state.values ? `${state.values.category} ${state.values.mainKind} ${state.values.ownTrade} ${state.error}` : ""} categories={categories} services={services} chosen={state.values?.category ?? chosen} own={state.values?.ownTrade ?? own} main={state.values ? state.values.mainKind : main} /><Submit busy="Saving">{cta}</Submit></form>;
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

export function AddressForm({ id, around, shopName, current, open, cta }: { id: string; around: { before: string; after: string }; shopName: string; current: string | null; open: boolean; cta: string }) {
  const [state, action] = useActionState(saveAddress.bind(null, id), none);
  const [slug, setSlug] = useState(current ?? suggestSlug(shopName));
  const [result, setResult] = useState<{ slug: string; ok: boolean; message: string } | null>(null);
  useEffect(() => {
    if (!slug || slug === current) return;
    let stale = false;
    let timer = window.setTimeout(async function look(tries = 3) {
      try {
        const answer = await checkAddress(id, slug);
        if (!stale) setResult({ slug, ...answer });
      } catch {
        // A weak connection gets two more goes. After that the save, which checks again, has the last word.
        if (!stale && tries > 1) timer = window.setTimeout(look, 1500, tries - 1);
      }
    }, 350);
    return () => { stale = true; clearTimeout(timer); };
  }, [slug, id, current]);
  const shown = result?.slug === slug ? result : null;
  return (
    <form action={action} className="space-y-6">
      <Problem state={state} />
      <div>
        <label htmlFor="slug" className="mb-1.5 block font-semibold">Your shop&apos;s address</label>
        <div className="flex items-stretch overflow-hidden border-2 border-line focus-within:border-market-deep">
          {around.before && <span className="flex items-center bg-sheet pl-3.5 pr-2 font-display text-soft sm:text-xl">{around.before}</span>}
          <input id="slug" name="slug" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[\s_]+/g, "-"))} className="min-h-14 min-w-0 flex-1 px-2.5 font-display text-xl font-semibold focus:outline-none" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={40} required aria-describedby="slug-status" />
          {around.after && <span className="flex items-center bg-sheet px-3.5 font-display text-xl text-soft">{around.after}</span>}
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

const FIRST = 6;
export function TemplateForm({ id, category, designs, chosen, cta }: { id: string; category: string; designs: Design[]; chosen: string; cta: string }) {
  const rows = "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4";
  const card = (t: Design) => (
    <label key={t.key} className="cursor-pointer overflow-hidden border-2 border-line hover:border-ink has-checked:border-market-deep has-checked:bg-sheet has-focus-visible:outline-3 has-focus-visible:outline-market-deep">
      <Shot design={t} live={`/stores/${id}/preview?draft=1&template=${t.key}`} className="border-b-2 border-line" />
      <span className="block p-3 sm:p-4">
        <span className="flex flex-wrap items-center gap-2.5 font-display text-xl font-semibold"><input type="radio" name="template" value={t.key} defaultChecked={t.key === chosen} className="h-5 w-5 accent-market-deep" /><span>{t.name}</span>{t.fresh && <New />}</span>
        {suits(t, category) && <span className="mt-1.5 block font-medium text-market-deep">Made for your kind of shop</span>}
        <span className="mt-1.5 block text-[15px] leading-snug text-soft">{t.about}</span>
      </span>
    </label>
  );
  const [state, action] = useActionState(saveTemplate.bind(null, id), none);
  return (
    <form action={action} className="space-y-6">
      <Problem state={state} />
      <fieldset>
        <legend className="sr-only">Design</legend>
        <div className={rows}>{designs.slice(0, FIRST).map(card)}</div>
        {designs.length > FIRST && (
          <details open={designs.slice(FIRST).some((d) => d.key === chosen)} className="mt-6">
            <summary className="btn-quiet w-full list-none sm:w-auto [&::-webkit-details-marker]:hidden">See more from the design vault</summary>
            <div className={`${rows} mt-6`}>{designs.slice(FIRST).map(card)}</div>
          </details>
        )}
      </fieldset>
      <Submit busy="Saving">{cta}</Submit>
    </form>
  );
}

export function LookForm({ id, captions, initial, logoId, shopName, cta }: { id: string; captions: string[]; initial: { color: string; headline: string }; logoId: string | null; shopName: string; cta: string }) {
  const [state, action] = useActionState(saveLook.bind(null, id), none);
  const [color, setColor] = useState(initial.color);
  const [caption, setCaption, box] = useTyped(initial.headline || captions[0]!);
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
      <div className="overflow-hidden border-2 border-line">
        <div className="flex min-h-32 items-end gap-4 p-5" style={{ background: color, color: shopColors(color).onColor }}>
          {logo && <img src={`/stores/${id}/media/${logo}`} alt="Your logo" className="h-14 w-14 bg-white object-contain p-1" />}
          <p className="min-w-0 truncate font-display text-3xl font-semibold">{shopName}</p>
        </div>
      </div>
      <div>
        <p className="mb-1.5 font-semibold">Logo (optional)</p>
        <input ref={picker} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Logo file" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }} />
        <button type="button" className="btn-quiet" disabled={uploading} onClick={() => picker.current?.click()}>{uploading ? "Uploading" : logo ? "Change logo" : "Upload a logo"}</button>
        {message && <div className="mt-3"><Notice tone={message.tone}>{message.text}</Notice></div>}
      </div>
      <Field label="Your colour" name="color" error={state.fields?.color} hint={contrast(color, "#FFFFFF") < 4.5 ? "This one is light, so text in it will be darkened to stay readable." : undefined}>
        <input id="color" name="color" type="color" value={color} onChange={(e) => setColor(e.target.value.toUpperCase())} className="block h-14 w-28 border-2 border-line bg-white p-1" />
      </Field>
      <Field label="Your caption" name="headline" error={state.fields?.headline} hint="The first words visitors read, in large letters. Write your own or tap one below.">
        <input ref={box} id="headline" name="headline" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={90} className="input" />
      </Field>
      <Captions captions={captions} chosen={caption} choose={setCaption} />
      <Submit busy="Saving">{cta}</Submit>
    </form>
  );
}

export function PublishForm({ id, open, label, className }: { id: string; open: boolean; label: string; className?: string }) {
  const [state, action] = useActionState(async () => setPublished(id, open), none);
  return <form action={action} className="space-y-4"><Problem state={state} /><Submit className={className} busy={open ? "Opening" : "Closing"}>{label}</Submit></form>;
}
