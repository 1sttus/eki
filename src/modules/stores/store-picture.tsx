"use client";
import { useRef, useState, useTransition } from "react";
import { StoreFront } from "@/components/store-front";
import { Notice } from "@/components/ui";
import { MAX_PHOTO_BYTES, PHOTO_TOO_BIG, shrinkPhoto } from "@/lib/shrink";
import { removeStorePicture, setStorePicture } from "./actions";

/** The seller's own picture of their shop front. It is saved as soon as it is uploaded, and the default one comes back when it is removed. */
export function StorePicture({ id, coverId, name, color, images }: { id: string; coverId: string | null; name: string; color: string; images: string[] }) {
  const [cover, setCover] = useState(coverId);
  const [message, setMessage] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const [busy, start] = useTransition();
  const picker = useRef<HTMLInputElement>(null);
  const run = (work: () => Promise<{ error?: string; id?: string }>, done: string) => start(async () => {
    try {
      const result = await work();
      if (result.error) return setMessage({ tone: "bad", text: result.error });
      setCover(result.id ?? null);
      setMessage({ tone: "good", text: done });
    } catch { setMessage({ tone: "bad", text: "That did not finish. Check your connection and try again." }); }
  });
  const upload = (file: File) => run(async () => {
    const small = await shrinkPhoto(file);
    if (small.size > MAX_PHOTO_BYTES) return { error: PHOTO_TOO_BIG };
    const form = new FormData();
    form.set("cover", small);
    return setStorePicture(id, form);
  }, "Your store picture is saved.");
  return (
    <div>
      <StoreFront picture={cover && `/stores/${id}/media/${cover}`} alt="Your store picture" name={name} color={color} images={images} className="block aspect-[16/10] w-full max-w-md rounded-2xl" />
      <p className="mt-3 max-w-md text-[15px] leading-snug text-soft">{cover ? "Customers see this on èki and at the top of your shop." : "This is the default picture. Upload a photo of your store front, your shelves or your work to replace it."}</p>
      <input ref={picker} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Store picture file" tabIndex={-1} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) upload(file); }} />
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <button type="button" className="btn-quiet" disabled={busy} onClick={() => picker.current?.click()}>{busy ? "One moment" : cover ? "Change picture" : "Upload a picture"}</button>
        {cover && <button type="button" className="link min-h-11" disabled={busy} onClick={() => run(() => removeStorePicture(id), "The default picture is back.")}>Remove</button>}
      </div>
      {message && <div className="mt-3 max-w-md"><Notice tone={message.tone}>{message.text}</Notice></div>}
    </div>
  );
}
