"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Field, Notice } from "@/components/ui";
import { MAX_PHOTO_BYTES, PHOTO_TOO_BIG, shrinkPhoto } from "@/lib/shrink";
import { saveDesign, uploadCover } from "@/modules/stores/actions";
import { Captions } from "@/modules/storefront/caption-picker";
import { captionsFor } from "@/modules/storefront/captions";
import { suits, type Design } from "@/modules/storefront/catalogue";
import { New, Shot, Vault, type Trade } from "@/modules/storefront/vault";

type Draft = Record<"template" | "color" | "headline" | "description" | "announcement" | "delivery" | "returns" | "instagram" | "coverId", string>;
const swatches = ["#2336FF", "#0B7043", "#C2185B", "#FF5A1F", "#FFC22E", "#FFC2D4", "#6A3FD1", "#8A6A4A", "#1F1F1F"];

export function Editor({ storeId, category, designs, trades, vault, saved, live }: { storeId: string; category: string; designs: Design[]; trades: Trade[]; vault: boolean; saved: Draft; live: string | null }) {
  const [draft, setDraft] = useState(saved);
  const [kept, setKept] = useState(saved);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [note, setNote] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const [saving, startSave] = useTransition();
  const [uploading, startUpload] = useTransition();
  const [showing, setShowing] = useState<"edit" | "shop">("edit");
  const [looking, setLooking] = useState(vault);
  const [phone, setPhone] = useState(true);
  const frame = useRef<HTMLIFrameElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const changed = JSON.stringify(draft) !== JSON.stringify(kept);

  const send = useCallback(() => {
    const { instagram: _, ...shown } = draft;
    frame.current?.contentWindow?.postMessage({ draft: new URLSearchParams({ draft: "1", ...shown }).toString() }, location.origin);
  }, [draft]);
  useEffect(() => { const timer = setTimeout(send, 250); return () => clearTimeout(timer); }, [send]);
  useEffect(() => {
    // Each page opened inside the preview says when it is ready, and is told what has changed so far.
    const listen = (e: MessageEvent) => { if (e.origin === location.origin && e.source === frame.current?.contentWindow && e.data?.previewReady) send(); };
    addEventListener("message", listen);
    return () => removeEventListener("message", listen);
  }, [send]);
  useEffect(() => {
    if (!changed) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [changed]);

  const set = (name: keyof Draft, value: string) => { setNote(null); setDraft((d) => ({ ...d, [name]: value })); };
  const field = (name: keyof Draft) => ({ id: name, name, value: draft[name], onChange: (e: { target: { value: string } }) => set(name, e.target.value), "aria-invalid": Boolean(errors[name]) });

  const save = () => startSave(async () => {
    const form = new FormData();
    for (const [name, value] of Object.entries(draft)) form.set(name, value);
    try {
      const state = await saveDesign(storeId, {}, form);
      setErrors(state.fields ?? {});
      if (state.ok) { setKept(draft); setNote({ tone: "good", text: live ? "Saved. Your shop is updated." : "Saved" }); }
      else setNote({ tone: "bad", text: state.error ?? Object.values(state.fields ?? {}).join(" ") });
    } catch { setNote({ tone: "bad", text: "That did not save. Check your connection and try again." }); }
  });
  const upload = (file: File) => startUpload(async () => {
    setNote(null);
    try {
      const small = await shrinkPhoto(file);
      if (small.size > MAX_PHOTO_BYTES) return setNote({ tone: "bad", text: PHOTO_TOO_BIG });
      const form = new FormData();
      form.set("cover", small);
      const result = await uploadCover(storeId, form);
      if (result.id) set("coverId", result.id);
      else setNote({ tone: "bad", text: result.error ?? "That photo did not upload. Try again." });
    } catch { setNote({ tone: "bad", text: "The upload did not finish. Check your connection and try again." }); }
  });

  const miniature = (key: string) => `/stores/${storeId}/preview?${new URLSearchParams({ draft: "1", template: key })}`;
  // The one in hand, then the best few for this kind of shop. The rest are in the vault.
  const inHand = designs.find((d) => d.key === draft.template);
  const short = [...new Set([designs.find((d) => d.key === kept.template), ...designs])].filter((d) => d !== undefined).slice(0, 6);
  const few = inHand && !short.includes(inHand) ? [inHand, ...short.slice(0, 5)] : short;
  const tab = "min-h-11 flex-1 px-5 font-display font-medium aria-pressed:bg-ink aria-pressed:text-white";
  return (
    <div className="flex h-dvh flex-col">
      <header className="flex items-center justify-between gap-3 border-b-2 border-line px-4 py-2.5 md:px-5">
        <Link className="link shrink-0" href={`/stores/${storeId}`}>Back to shop</Link>
        <h1 className="truncate text-xl max-sm:sr-only">Design your shop</h1>
        <div className="flex items-center gap-4">
          {live && <a className="link max-sm:hidden" href={live} target="_blank" rel="noreferrer">Open shop</a>}
          <button type="button" className="btn" disabled={!changed || saving || uploading} onClick={save}>{saving ? "Saving" : "Save changes"}</button>
        </div>
      </header>
      {note && <div className="border-b-2 border-line px-4 py-2 md:px-5"><Notice tone={note.tone}>{note.text}</Notice></div>}
      <div className="grid min-h-0 flex-1 lg:grid-cols-[26rem_1fr]">
        <div className={`min-h-0 space-y-9 overflow-y-auto px-4 py-6 md:px-5 ${showing === "shop" ? "max-lg:hidden" : ""}`}>
          <fieldset>
            <legend className="mb-3 font-display text-xl font-semibold">Design</legend>
            <button type="button" className="btn-dark mb-4 w-full" onClick={() => setLooking(true)}>Open the design vault</button>
            <div className="grid grid-cols-3 gap-3">
              {few.map((t) => (
                <label key={t.key} className="cursor-pointer font-medium leading-tight">
                  <input type="radio" name="template" value={t.key} checked={draft.template === t.key} onChange={() => set("template", t.key)} className="peer sr-only" />
                  <Shot design={t} live={miniature(t.key)} className="mb-1.5 outline-offset-2 peer-checked:outline-3 peer-checked:outline-market-deep peer-focus-visible:outline-3 peer-focus-visible:outline-ink" />
                  <span className="flex flex-wrap items-center gap-1.5">{t.name}{t.fresh && <New />}</span>{suits(t, category) && <span className="block text-[15px] font-normal text-market-deep">For your trade</span>}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-3 font-display text-xl font-semibold">Colour</legend>
            <div className="flex flex-wrap items-center gap-2.5">
              {swatches.map((c) => <button key={c} type="button" aria-label={`Use ${c}`} aria-pressed={draft.color === c} onClick={() => set("color", c)} className="h-11 w-11 rounded-full outline-offset-2 aria-pressed:outline-3 aria-pressed:outline-market-deep" style={{ background: c }} />)}
              <label htmlFor="color" className="sr-only">Any colour</label>
              <input id="color" name="color" type="color" value={draft.color} onChange={(e) => set("color", e.target.value.toUpperCase())} className="h-11 w-20 border-2 border-line bg-white p-1" />
            </div>
          </fieldset>
          <section>
            <h2 className="mb-1 text-xl">Store picture</h2>
            <p className="mb-3 text-[15px] leading-snug text-soft">Your store front, your shelves or your work. A wide photo works best. Customers see it on èki and at the top of your shop. Without one, èki shows a default picture.</p>
            {draft.coverId && <img src={`/stores/${storeId}/media/${draft.coverId}`} alt="Your store picture" className="mb-3 aspect-[16/9] w-full rounded-2xl object-cover" />}
            <input ref={picker} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Store picture file" tabIndex={-1} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) upload(file); }} />
            <div className="flex gap-3">
              <button type="button" className="btn-quiet" disabled={uploading} onClick={() => picker.current?.click()}>{uploading ? "Uploading" : draft.coverId ? "Change picture" : "Upload a picture"}</button>
              {draft.coverId && <button type="button" className="link min-h-11" onClick={() => set("coverId", "")}>Remove</button>}
            </div>
          </section>
          <section className="space-y-5">
            <h2 className="text-xl">Words</h2>
            <Field label="Caption" name="headline" error={errors.headline} hint="The first words visitors read, in large letters. Write your own or tap one below."><input {...field("headline")} maxLength={90} placeholder={captionsFor(category)[0]} className="input" /></Field>
            <Captions captions={captionsFor(category)} chosen={draft.headline} choose={(c) => set("headline", c)} />
            <Field label="About your shop" name="description" error={errors.description}><textarea {...field("description")} rows={3} maxLength={500} className="input" /></Field>
            <Field label="Strip at the top" name="announcement" error={errors.announcement} hint="News worth a line, like: Free delivery in Yaba this week."><input {...field("announcement")} maxLength={90} className="input" /></Field>
          </section>
          <section className="space-y-5 pb-6">
            <h2 className="text-xl">What buyers ask</h2>
            <Field label="Delivery" name="delivery" error={errors.delivery} hint="Where you deliver, how long it takes and what it costs."><textarea {...field("delivery")} rows={3} maxLength={400} className="input" /></Field>
            <Field label="Returns" name="returns" error={errors.returns} hint="What happens if something is wrong."><textarea {...field("returns")} rows={3} maxLength={400} className="input" /></Field>
            <Field label="Instagram" name="instagram" error={errors.instagram}><input {...field("instagram")} maxLength={80} placeholder="@yourshop" autoCapitalize="none" autoCorrect="off" className="input" /></Field>
          </section>
        </div>
        <div className={`flex min-h-0 flex-col bg-sheet ${showing === "edit" ? "max-lg:hidden" : ""}`}>
          <div className="hidden justify-center gap-1 py-2.5 lg:flex">
            <button type="button" className={`${tab} !flex-none`} aria-pressed={phone} onClick={() => setPhone(true)}>Phone</button>
            <button type="button" className={`${tab} !flex-none`} aria-pressed={!phone} onClick={() => setPhone(false)}>Computer</button>
          </div>
          <iframe ref={frame} src={`/stores/${storeId}/preview?draft=1`} title="Your shop" className={`min-h-0 w-full flex-1 bg-white ${phone ? "lg:mx-auto lg:mb-5 lg:max-w-[390px]" : ""}`} />
        </div>
      </div>
      <Vault designs={designs} trades={trades} category={category} chosen={draft.template} saved={kept.template} live={miniature} open={looking} close={() => setLooking(false)}
        choose={(key) => { set("template", key); setLooking(false); setShowing("shop"); }} />
      <div className="flex gap-1 border-t-2 border-line p-2 lg:hidden">
        <button type="button" className={tab} aria-pressed={showing === "edit"} onClick={() => setShowing("edit")}>Edit</button>
        <button type="button" className={tab} aria-pressed={showing === "shop"} onClick={() => setShowing("shop")}>See my shop</button>
      </div>
    </div>
  );
}
