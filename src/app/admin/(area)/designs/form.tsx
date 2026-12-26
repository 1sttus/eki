"use client";
import { useActionState, useState } from "react";
import { Submit } from "@/components/submit";
import { Field, Notice } from "@/components/ui";
import { saveVaultDesign } from "@/modules/administration/design-actions";
import { corners, layouts, letters, START, type Design, type LayoutKey, type Style } from "@/modules/storefront/catalogue";
import type { FormState } from "@/modules/stores/form-state";
import { lookOf } from "./look";

export interface Draft extends Omit<Design, "key"> { published: boolean; sort: number }
const tick = "flex min-h-11 cursor-pointer items-center gap-3";
const box = "h-5 w-5 shrink-0 accent-market-deep";

/** The preview follows every change. Nothing reaches sellers until it is saved and published. */
export function DesignForm({ id, trades, initial }: { id: string | null; trades: { key: string; name: string }[]; initial: Draft }) {
  const [state, action] = useActionState<FormState, FormData>(saveVaultDesign.bind(null, id), {});
  const [d, setD] = useState(initial);
  const set = (change: Partial<Draft>) => setD((now) => ({ ...now, ...change }));
  const restyle = (change: Style) => set({ style: Object.fromEntries(Object.entries({ ...d.style, ...change }).filter(([, v]) => v)) as Style });
  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <form action={action} className="space-y-8">
        {(state.ok || state.error) && <Notice tone={state.ok ? "good" : "bad"}>{state.ok ?? state.error}</Notice>}
        <Field label="Name" name="name" error={state.fields?.name}><input id="name" name="name" className="input" value={d.name} onChange={(e) => set({ name: e.target.value })} required maxLength={30} /></Field>
        <Field label="What sellers read about it" name="about" error={state.fields?.about} hint="How it looks and who it is for."><textarea id="about" name="about" className="input" rows={3} value={d.about} onChange={(e) => set({ about: e.target.value })} required maxLength={160} /></Field>
        <Field label="Layout" name="layout" error={state.fields?.layout} hint="How the page is built. The settings below change its character.">
          <select id="layout" name="layout" className="input" value={d.layout} onChange={(e) => set({ layout: e.target.value as LayoutKey })}>{Object.entries(layouts).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select>
        </Field>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Letters" name="letters"><select id="letters" name="letters" className="input" value={d.style.letters ?? ""} onChange={(e) => restyle({ letters: e.target.value as Style["letters"] })}><option value="">As the layout has them</option>{Object.entries(letters).map(([key, l]) => <option key={key} value={key}>{l.name}</option>)}</select></Field>
          <Field label="Corners" name="corners"><select id="corners" name="corners" className="input" value={d.style.corners ?? ""} onChange={(e) => restyle({ corners: e.target.value as Style["corners"] })}><option value="">As the layout has them</option>{Object.entries(corners).map(([key, c]) => <option key={key} value={key}>{c.name}</option>)}</select></Field>
        </div>
        <div>
          <label className={tick}><input type="checkbox" name="own-page" className={box} checked={Boolean(d.style.page)} onChange={(e) => restyle({ page: e.target.checked ? "#FFF6E9" : undefined })} />Give the page its own colour</label>
          {d.style.page && <div className="mt-2 flex items-center gap-3"><input type="color" name="page" aria-label="Page colour" value={d.style.page} onChange={(e) => restyle({ page: e.target.value.toUpperCase() })} className="h-11 w-20 border-2 border-line bg-white p-1" /><span className="text-[15px] text-soft">Words turn white by themselves on a dark page.</span></div>}
        </div>
        <fieldset>
          <legend className="mb-1.5 font-medium">Kinds of shop it was made for</legend>
          <p className="mb-2 text-[15px] text-soft">These sellers see it first. Tick none if it suits any shop.</p>
          <div className="grid sm:grid-cols-2">{trades.map((t) => <label key={t.key} className={tick}><input type="checkbox" name="trades" value={t.key} className={box} checked={d.trades.includes(t.key)} onChange={(e) => set({ trades: e.target.checked ? [...d.trades, t.key] : d.trades.filter((x) => x !== t.key) })} />{t.name}</label>)}</div>
        </fieldset>
        {id === START ? <input type="hidden" name="sort" value="1" /> : <Field label="Place in the vault" name="sort" error={state.fields?.sort} hint="Lower numbers come first."><input id="sort" name="sort" type="number" min={1} max={999} className="input max-w-32" value={d.sort} onChange={(e) => set({ sort: Number(e.target.value) })} required /></Field>}
        <div>
          <label className={tick}><input type="checkbox" name="fresh" className={box} checked={d.fresh} onChange={(e) => set({ fresh: e.target.checked })} />Mark as new</label>
          {id === START ? <><input type="hidden" name="published" value="on" /><p className="mt-1 text-[15px] text-soft">New shops open in this design, so it is always published.</p></>
            : <label className={tick}><input type="checkbox" name="published" className={box} checked={d.published} onChange={(e) => set({ published: e.target.checked })} />Published. Sellers can choose it</label>}
        </div>
        <Submit busy="Saving">{id ? "Save design" : "Add to the vault"}</Submit>
      </form>
      <div className="lg:sticky lg:top-6 lg:self-start">
        <h2 className="mb-3 text-xl">With sample goods</h2>
        <iframe src={lookOf(d)} title="How it looks" className="h-[42rem] w-full max-w-sm border-2 border-line bg-white" />
      </div>
    </div>
  );
}
