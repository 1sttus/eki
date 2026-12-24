"use client";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { Notice } from "@/components/ui";
import { MAX_PHOTO_BYTES, PHOTO_TOO_BIG, shrinkPhoto } from "@/lib/shrink";
import { changePhoto, uploadPhoto } from "@/modules/stores/actions";

interface Photo { id: string; assetId: string; scene: string | null }

export function Photos({ storeId, productId, name, photos, most }: { storeId: string; productId: string; name: string; photos: Photo[]; most: number }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const run = (work: () => Promise<string | undefined>) => start(async () => {
    setError("");
    try { setError((await work()) ?? ""); } catch { setError("That did not finish. Check your connection and try again."); }
  });
  const upload = (file: File) => run(async () => {
    const small = await shrinkPhoto(file);
    if (small.size > MAX_PHOTO_BYTES) return PHOTO_TOO_BIG;
    const form = new FormData();
    form.set("photo", small);
    return (await uploadPhoto(storeId, productId, form)).error;
  });
  const act = "min-h-11 text-left font-medium underline-offset-4 hover:underline disabled:opacity-60";
  return (
    <section aria-labelledby="photos" className="mb-10">
      <h2 id="photos" className="text-2xl">Photos</h2>
      <p className="mb-4 mt-1.5 text-soft">The first one shows in your shop. Add up to {most}.</p>
      {error && <div className="mb-4"><Notice tone="bad">{error}</Notice></div>}
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {photos.map((p, i) => (
          <li key={p.id}>
            <img src={`/stores/${storeId}/media/${p.assetId}`} alt={`${name}, photo ${i + 1}`} className="aspect-[4/5] w-full rounded-md bg-sheet object-cover" />
            <Link href={`/stores/${storeId}/products/${productId}/photos/${p.id}`} className="btn mt-3 w-full !px-3" aria-label={`Photo studio, photo ${i + 1}`}>Photo studio</Link>
            <div className="mt-1 flex justify-between gap-2 px-1 text-[15px]">
              {i > 0 ? <button type="button" className={act} disabled={busy} onClick={() => run(async () => { await changePhoto(storeId, productId, p.id, "first"); return undefined; })} aria-label={`Show photo ${i + 1} first`}>Show first</button> : <span />}
              <button type="button" className={`${act} text-red`} disabled={busy} onClick={() => run(async () => { await changePhoto(storeId, productId, p.id, "remove"); return undefined; })} aria-label={`Remove photo ${i + 1}`}>Remove</button>
            </div>
          </li>
        ))}
        {photos.length < most && (
          <li>
            <input ref={picker} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Add a photo" tabIndex={-1} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) upload(file); }} />
            <button type="button" disabled={busy} onClick={() => picker.current?.click()} className="grid aspect-[4/5] w-full place-items-center rounded-md border-2 border-dashed border-soft p-3 text-center font-display font-medium hover:border-cobalt hover:bg-sheet">{busy ? "One moment" : "Add a photo"}</button>
          </li>
        )}
      </ul>
    </section>
  );
}
