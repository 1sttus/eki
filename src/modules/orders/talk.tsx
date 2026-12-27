"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { shrinkPhoto } from "@/lib/shrink";
import { useReady } from "@/lib/use-bags";

export interface Look { button: string; quiet: string; box: string; muted: string }
export const shopLook: Look = { button: "shop-btn", quiet: "shop-btn-quiet", box: "block min-h-12 w-full rounded-[min(var(--card-r),0.8rem)] border border-(--line) bg-(--page) px-3.5 py-2.5", muted: "text-(--muted)" };
export const deskLook: Look = { button: "btn", quiet: "btn-quiet", box: "input", muted: "text-soft" };
const MOST = 4 * 1024 * 1024;
type Sent = { error?: string };

/** Writes a message with files or a link. The files go up one at a time as they are picked, so a weak connection loses only one. */
export function Composer({ look, label, hint, button, link, attach, send, shrink }: {
  look: Look; label: string; hint?: string; button: string; /** Asks for a link as well. */ link?: string; shrink?: boolean;
  attach: (form: FormData) => Promise<{ id?: string; error?: string }>; send: (w: { body: string; link: string; files: string[] }) => Promise<Sent>;
}) {
  const [files, setFiles] = useState<{ id: string; name: string }[]>([]);
  const [rising, setRising] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [turn, setTurn] = useState(0);
  const loaded = useReady();
  const pick = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const name = `say${label.length}${button.length}`;
  const add = async (picked: File[]) => {
    setError("");
    for (const [i, file] of picked.entries()) {
      setRising(picked.length > 1 ? `Adding ${i + 1} of ${picked.length}` : `Adding ${file.name}`);
      try {
        // A customer's photo only has to be clear. Finished work is sent as it is.
        const small = shrink && file.type.startsWith("image/") ? await shrinkPhoto(file) : file;
        if (small.size > MOST) { setError(`${file.name} is over 4 MB. Put it on Google Drive, Dropbox or WeTransfer and send the link instead.`); continue; }
        const form = new FormData();
        form.set("file", small, file.name);
        const done = await attach(form);
        if (done.id) setFiles((f) => [...f, { id: done.id!, name: file.name }]);
        else { setError(done.error ?? "That file could not be added."); break; }
      } catch { setError(`${file.name} did not go through. Check your internet and add it again.`); break; }
    }
    setRising("");
    if (pick.current) pick.current.value = "";
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || rising) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const done = await send({ body: String(form.get("body") ?? "").trim(), link: String(form.get("link") ?? "").trim(), files: files.map((f) => f.id) });
      if (done.error) setError(done.error);
      else { setFiles([]); setTurn((t) => t + 1); router.refresh(); }
    } catch { setError("No connection. Check your internet and try again."); }
    setBusy(false);
  };
  return (
    <form key={turn} onSubmit={submit} className="space-y-3">
      <div><label htmlFor={name} className="mb-1.5 block font-medium">{label}</label><textarea id={name} name="body" rows={3} maxLength={2000} className={look.box} />{hint && <p className={`mt-1.5 text-[15px] ${look.muted}`}>{hint}</p>}</div>
      {link && <div><label htmlFor={`${name}-link`} className="mb-1.5 block font-medium">{link}</label><input id={`${name}-link`} name="link" type="text" inputMode="url" placeholder="https://" maxLength={500} autoCapitalize="none" className={look.box} /></div>}
      {files.length > 0 && <ul className="flex flex-wrap gap-2">{files.map((f) => <li key={f.id} className="flex max-w-full items-center gap-2 border border-current/20 py-1 pl-3 pr-1 text-[15px]"><span className="truncate">{f.name}</span><button type="button" aria-label={`Leave out ${f.name}`} onClick={() => setFiles(files.filter((x) => x.id !== f.id))} className="grid h-9 w-9 place-items-center text-lg">×</button></li>)}</ul>}
      {error && <p role="alert" className="font-semibold">{error}</p>}
      <p role="status" className={rising ? "" : "sr-only"}>{rising}</p>
      <div className="flex flex-wrap items-center gap-3">
        <button className={look.button} disabled={!loaded || busy || Boolean(rising)}>{busy ? "Sending" : button}</button>
        <label className={`${look.quiet} relative cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-2`}>Add files<input ref={pick} type="file" multiple disabled={!loaded || Boolean(rising)} accept="image/jpeg,image/png,image/webp,application/pdf,.zip" onChange={(e) => void add([...(e.target.files ?? [])])} className="absolute inset-0 cursor-pointer opacity-0" /></label>
      </div>
    </form>
  );
}

/** One tap that does something and says what went wrong. */
export function Act({ look, label, busy: waiting = "One moment", quiet, sure, run }: { look: Look; label: string; busy?: string; quiet?: boolean; /** Asks once more first. */ sure?: string; run: () => Promise<Sent | void> }) {
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState(false);
  const [error, setError] = useState("");
  const loaded = useReady();
  const router = useRouter();
  const go = async () => {
    if (sure && !asked) return setAsked(true);
    setBusy(true);
    setError("");
    try { const done = await run(); if (done?.error) setError(done.error); else router.refresh(); } catch { setError("No connection. Check your internet and try again."); }
    setBusy(false);
    setAsked(false);
  };
  return <div>{error && <p role="alert" className="mb-3 font-semibold">{error}</p>}<button type="button" disabled={busy || !loaded} onClick={() => void go()} className={quiet ? look.quiet : look.button}>{busy ? waiting : asked ? sure : label}</button></div>;
}
