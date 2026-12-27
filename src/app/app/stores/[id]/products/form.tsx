"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Submit } from "@/components/submit";
import { Field, Notice } from "@/components/ui";
import { MAX_PHOTO_BYTES, PHOTO_TOO_BIG, shrinkPhoto } from "@/lib/shrink";
import { saveProduct } from "@/modules/stores/actions";
import type { FormState } from "@/modules/stores/form-state";
import type { KindGroup } from "@/modules/stores/kinds";
import { isJob, type Style } from "@/modules/orders/ways";
import { styleFor } from "@/modules/stores/styles";
import type { ShopStyle } from "@/modules/stores/trades";
import { Choices, type Row } from "./choices";
import { HowOrdered, Packages, Questions, type Pack } from "./packages";

interface Initial { id: string; name: string; description: string; price: string; stock: string; was: string; section: string; kind: string; ownKind: string; what: string; serviceAt: string; featured: string; hidden: string; tags: string; options: string[]; rows: Row[]; style: Style | ""; minutes: string; questions: string; packs: Pack[] }

export function ProductForm({ storeId, currency, sections, aisles, named, trade, main, mainStyle, initial }: { /** What the shop mostly offers. */ main?: string | null; /** How a service shop mostly works. */ mainStyle?: ShopStyle | null; /** Kinds other sellers have named. */ named: string[]; trade: string; storeId: string; currency: string; sections: string[]; aisles: KindGroup[]; initial?: Initial }) {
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
  const v: Partial<Record<string, string>> = state.values ?? (initial ? { name: initial.name, description: initial.description, price: initial.price, stock: initial.stock, was: initial.was, section: initial.section, kind: initial.kind, ownKind: initial.ownKind, what: initial.what, serviceAt: initial.serviceAt, featured: initial.featured, hidden: initial.hidden, tags: initial.tags, style: initial.style, minutes: initial.minutes, questions: initial.questions } : main && trade === "services" ? { kind: main } : {});
  const e = state.fields ?? {};
  const [service, setService] = useState((v.what ?? (trade === "services" ? "service" : "goods")) === "service");
  const [kind, setKind] = useState(v.kind ?? "");
  // Follows the kind of service until the seller picks a way themselves.
  const [picked, setPicked] = useState<Style | "" | null>(initial ? initial.style : null);
  // React empties a form once its answer is in, and puts ticks and lists back to how they first loaded. These are made
  // again for every answer, so that what is shown is always what will be sent.
  const [answer, setAnswer] = useState({ state, turn: 0 });
  if (answer.state !== state) {
    setAnswer({ state, turn: answer.turn + 1 });
    setKind(v.kind ?? "");
    if (v.style !== undefined) setPicked(v.style as Style | "");
    else if (state.ok && !initial) setPicked(null);
    if (v.what) setService(v.what === "service");
  }
  const offered = aisles.filter((a) => a.service === service);
  const known = kind === "own" || offered.some((a) => a.kinds.some((k) => k.key === kind)) ? kind : "";
  const style = service ? (picked ?? (mainStyle && known === (main ?? "") ? (mainStyle === "day" ? "" : mainStyle) : styleFor(known))) : "", job = isJob(style as Style);
  const places = [["either", "At my place or the customer's"], ["shop", "At my place"], ["customer", "I go to the customer"], ["online", style === "visit" ? "Online, on a call or video" : "Online, nobody has to meet"]].filter(([k]) => k !== "online" || style !== "shoot") as [string, string][];
  return (
    <form action={action} className="space-y-5">
      {state.error && <Notice tone="bad">{state.error}</Notice>}
      {state.ok && <Notice tone="good">{state.ok}{!initial && state.photoId && <> <Link className="underline underline-offset-4" href={`/stores/${storeId}/products/${state.id}/photos/${state.photoId}`}>Give its photo a studio look</Link></>}</Notice>}
      <fieldset key={`what${answer.turn}`}>
        <legend className="mb-1.5 font-medium">What are you adding?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {([["goods", "Goods", "Something the customer gets, like a bag or a cake."], ["service", "A service", "Something you do, like a haircut or a logo."]] as const).map(([value, title, text]) => (
            <label key={value} className="flex cursor-pointer items-start gap-3 border-2 border-line px-4 py-3 hover:border-ink has-checked:border-market-deep has-checked:bg-sheet has-focus-visible:outline-3 has-focus-visible:outline-market-deep">
              <input type="radio" name="what" value={value} defaultChecked={service === (value === "service")} onChange={() => setService(value === "service")} className="mt-0.5 h-5 w-5 shrink-0 accent-market-deep" />
              <span><span className="block font-semibold">{title}</span><span className="block text-[15px] leading-snug text-soft">{text}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      {service && <HowOrdered value={style} turn={answer.turn} onPick={setPicked} />}
      <Field label={service ? "Name of the service" : "Product name"} name="name" defaultValue={v.name ?? ""} error={e.name} required maxLength={120} />
      <div className="grid gap-5 sm:grid-cols-2">
        {!job && <Field label={`Price (${currency})`} name="price" inputMode="decimal" defaultValue={v.price ?? ""} error={e.price} required />}
        {!job && <Field label="Old price (optional)" name="was" inputMode="decimal" defaultValue={v.was ?? ""} error={e.was} hint="Shown crossed out, with the saving." />}
        {style === "visit" && <Field label="How long does it take, in minutes?" name="minutes" inputMode="numeric" maxLength={3} defaultValue={v.minutes ?? ""} error={e.minutes} required hint="Sets your free times and how long people wait, so be honest about it." />}
        <Field label="Section (optional)" name="section" list="sections" defaultValue={v.section ?? ""} error={e.section} maxLength={40} autoComplete="off" hint={`Groups ${service ? "services" : "products"} in your shop, like: ${service ? "Bridal" : "Dresses"}.`} />
        <Field label="Where on the èki market?" name="kind" error={e.kind} hint="èki picks from the name unless you choose.">
          <select id="kind" name="kind" key={`${answer.turn}${service}`} defaultValue={known} onChange={(x) => setKind(x.target.value)} className="input">
            <option value="">Let èki choose</option>
            {offered.map((a) => <optgroup key={a.name} label={a.name}>{a.kinds.map((k) => <option key={k.key} value={k.key}>{k.name}</option>)}</optgroup>)}
            <option value="own">Something else, I will name it</option>
          </select>
        </Field>
        {known === "own" && <Field label="What do you call it?" name="ownKind" list="named" defaultValue={v.ownKind ?? ""} error={e.ownKind} maxLength={30} autoComplete="off" required hint={`Your own category, like: ${service ? "Pet grooming" : "Pet supplies"}. It shows on the èki market once your shop is on it.`} />}
        {service && (
          <Field label="Where is it done?" name="serviceAt" error={e.serviceAt} hint={style === "visit" || style === "shoot" ? "Your working hours and home visits are set in Settings, under Bookings. For a call, you send the link once it is booked." : style === "project" ? undefined : "Customers pick a day when they book, and you agree it."}>
            <select id="serviceAt" name="serviceAt" defaultValue={v.serviceAt && places.some(([k]) => k === v.serviceAt) ? v.serviceAt : style === "project" ? "online" : "either"} key={`${answer.turn}${style}`} className="input">{places.map(([k, text]) => <option key={k} value={k}>{text}</option>)}</select>
          </Field>
        )}
        {!service && <Field label="How many in stock? (optional)" name="stock" inputMode="numeric" defaultValue={v.stock ?? ""} error={e.stock} hint="Leave empty if you make to order, or if you count each size or colour below." />}
        {initial && !service && <input type="hidden" name="stockWas" value={initial.stock} />}
      </div>
      {job && <Packages turn={answer.turn} key={`packs${JSON.stringify(initial?.packs ?? state.id ?? "")}`} style={style as Style} currency={currency} saved={initial?.packs ?? []} error={e.packages} />}
      {job && <Questions key={`questions${initial ? "" : state.id ?? ""}`} kind={known} initial={v.questions ?? ""} error={e.questions} />}
      {!job && <Choices service={service} timed={style === "visit"} key={JSON.stringify(initial?.rows ?? state.id ?? "")} currency={currency} options={initial?.options ?? []} saved={initial?.rows ?? []} error={e.variants} />}
      <Field label="Description (optional)" name="description" error={e.description}>
        <textarea id="description" name="description" rows={3} maxLength={1000} defaultValue={v.description ?? ""} className="input" />
      </Field>
      <Field label="Tags (optional)" name="tags" defaultValue={v.tags ?? ""} error={e.tags} maxLength={400} hint="Other words people search for, with a comma between each, like: party, ankara." />
      <datalist id="named">{named.map((n) => <option key={n} value={n} />)}</datalist>
      <datalist id="sections">{sections.map((s) => <option key={s} value={s} />)}</datalist>
      {!initial && <Field label="Photo (optional)" name="photo" type="file" accept="image/png,image/jpeg,image/webp" hint="A phone photo is fine. The photo studio can give it a clean background afterwards." />}
      <label className="flex min-h-12 items-center gap-3 font-medium"><input type="checkbox" name="featured" defaultChecked={v.featured === "on"} className="h-5 w-5 accent-market-deep" />Show this near the top of my shop</label>
      <label className="flex min-h-12 items-center gap-3 font-medium"><input type="checkbox" name="hidden" defaultChecked={v.hidden === "on"} className="h-5 w-5 accent-market-deep" />Hide this from my shop for now</label>
      <Submit busy="Saving">{initial ? service ? "Save service" : "Save product" : service ? "Add service" : "Add product"}</Submit>
    </form>
  );
}
