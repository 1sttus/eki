"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { Notice } from "@/components/ui";
import { changePhoto, applyScene } from "@/modules/stores/actions";
import { scenes } from "@/modules/studio/scenes";

export function Studio({ storeId, productId, photoId, name, original, ready: cut, current }: { storeId: string; productId: string; photoId: string; name: string; original: string; ready: boolean; current: string | null }) {
  const router = useRouter();
  const [ready, setReady] = useState(cut);
  const [scene, setScene] = useState<string>(current ?? "tint");
  const [error, setError] = useState("");
  const [saving, start] = useTransition();
  const address = `/stores/${storeId}/studio/${photoId}`;
  const mine = `/stores/${storeId}/media/${original}`;

  const lift = useCallback(async () => {
    setError("");
    try {
      const response = await fetch(address, { method: "POST" });
      const answer = (await response.json()) as { ok?: boolean; error?: string };
      if (answer.ok) setReady(true);
      else setError(answer.error ?? "The studio could not finish this photo. Try again.");
    } catch {
      setError("We could not reach the studio. Check your connection and try again.");
    }
  }, [address]);
  useEffect(() => { if (!cut) void lift(); }, [cut, lift]);

  const back = `/stores/${storeId}/products/${productId}`;
  const keep = () => start(async () => {
    setError("");
    try {
      if (scene === "") await changePhoto(storeId, productId, photoId, "original");
      else {
        const state = await applyScene(storeId, productId, photoId, scene);
        if (state.error) return setError(state.error);
      }
      router.push(back);
    } catch { setError("That did not save. Check your connection and try again."); }
  });

  return (
    <div className="grid gap-6 md:grid-cols-[1.1fr_1fr] md:gap-8">
      <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-sheet">
        {ready && scene ? (
          <img key={scene} src={`${address}?scene=${scene}`} alt={`${name}, ${scenes.find((s) => s.key === scene)?.name}`} className="h-full w-full object-cover" />
        ) : (
          <img src={mine} alt={`${name}, your photo`} className={`h-full w-full object-cover ${ready || error ? "" : "studio-busy"}`} />
        )}
        {!ready && !error && <p role="status" className="absolute inset-x-3 bottom-3 rounded-md bg-ink px-4 py-3 text-center font-medium text-white">Cutting out your product. This takes a few seconds.</p>}
      </div>
      <div>
        {error && <div className="mb-5 space-y-4"><Notice tone="bad">{error}</Notice>{!ready && <button type="button" className="btn-quiet" onClick={() => void lift()}>Try again</button>}</div>}
        {ready && (
          <>
            <fieldset>
              <legend className="mb-3 font-display text-xl font-semibold">Choose a background</legend>
              <div className="grid grid-cols-3 gap-3">
                {scenes.map((s) => (
                  <label key={s.key} className="cursor-pointer text-[15px] leading-tight">
                    <input type="radio" name="scene" value={s.key} checked={scene === s.key} onChange={() => setScene(s.key)} className="peer sr-only" />
                    <img src={`${address}?scene=${s.key}&size=small`} alt="" className="mb-1.5 aspect-[4/5] w-full rounded-md bg-sheet object-cover outline-offset-2 peer-checked:outline-3 peer-checked:outline-cobalt peer-focus-visible:outline-3 peer-focus-visible:outline-ink" />
                    {s.name}
                  </label>
                ))}
                {current && (
                  <label className="cursor-pointer text-[15px] leading-tight">
                    <input type="radio" name="scene" value="" checked={scene === ""} onChange={() => setScene("")} className="peer sr-only" />
                    <img src={mine} alt="" className="mb-1.5 aspect-[4/5] w-full rounded-md bg-sheet object-cover outline-offset-2 peer-checked:outline-3 peer-checked:outline-cobalt peer-focus-visible:outline-3 peer-focus-visible:outline-ink" />
                    My own photo
                  </label>
                )}
              </div>
            </fieldset>
            <button type="button" className="btn mt-6 w-full" disabled={saving} onClick={keep}>{saving ? "Saving" : "Use this photo"}</button>
            <p className="mt-3 text-[15px] text-soft">Your own photo is kept. You can go back to it at any time.</p>
          </>
        )}
      </div>
    </div>
  );
}
