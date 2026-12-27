"use client";
import type { DoneAt } from "@/modules/orders/ways";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { TimePicker, type Chosen } from "@/app/app/buy/[slug]/times";
import { attachFile, changeWork, choosePicture, iAmHere, moveBooking, takeWork, writeToShop } from "@/modules/orders/actions";
import { Act, Composer, shopLook } from "@/modules/orders/talk";

/** Looks again on its own while someone is waiting for their turn. */
export function Keep({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const look = () => { if (document.visibilityState === "visible") router.refresh(); };
    const timer = setInterval(look, seconds * 1000);
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", look); };
  }, [router, seconds]);
  return null;
}

export const HereButton = ({ orderKey }: { orderKey: string }) => <Act look={shopLook} label="I am at the shop" run={() => iAmHere(orderKey)} />;

export function MoveForm({ orderKey, storeId, asked, place }: { orderKey: string; storeId: string; asked: string; place: DoneAt }) {
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<Chosen>(null);
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="shop-btn-quiet">Change the time</button>;
  return (
    <div className="mt-2 w-full rounded-(--card-r) border border-(--line) p-5">
      <h3 className="mb-3 text-xl">Pick another time</h3>
      <TimePicker storeId={storeId} asked={asked} place={place} chosen={chosen} onChoose={setChosen} only="times" />
      <div className="mt-5 flex flex-wrap gap-3">
        {chosen && "at" in chosen && <Act look={shopLook} label="Move it" run={async () => { const done = await moveBooking(orderKey, chosen.at); if (!done.error) setOpen(false); return done; }} />}
        <button type="button" onClick={() => setOpen(false)} className="shop-btn-quiet">Keep my time</button>
      </div>
    </div>
  );
}

export const Say = ({ orderKey, shop }: { orderKey: string; shop: string }) =>
  <Composer look={shopLook} shrink label={`Write to ${shop}`} hint="Add pictures, a logo or anything that helps." button="Send" attach={(f) => attachFile(orderKey, f)} send={(w) => writeToShop(orderKey, w)} />;

/** What the customer decides once the work is in front of them. */
export function Decide({ orderKey, left, locked }: { orderKey: string; /** Null means as many as it takes. */ left: number | null; locked: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-5 space-y-5">
      <div className="flex flex-wrap gap-3">
        {!locked && <Act look={shopLook} label="Accept the work" sure="Yes, I am happy with it" run={() => takeWork(orderKey)} />}
        {left !== 0 && !open && <button type="button" onClick={() => setOpen(true)} className="shop-btn-quiet">Ask for a change</button>}
      </div>
      {open && <Composer look={shopLook} shrink label="What should change?" hint={left === null ? "Say it all in one go, so it is right the next time." : `This uses 1 of the ${left} ${left === 1 ? "change" : "changes"} left in your package. Say it all in one go.`} button="Ask for this change" attach={(f) => attachFile(orderKey, f)} send={async (w) => { const done = await changeWork(orderKey, w); if (!done.error) setOpen(false); return done; }} />}
    </div>
  );
}

export function PickPicture({ orderKey, file, picked, name }: { orderKey: string; file: string; picked: boolean; name: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const flip = async () => {
    setBusy(true); setError("");
    try { const done = await choosePicture(orderKey, file, !picked); if (done.error) setError(done.error); else router.refresh(); } catch { setError("No connection. Try again."); }
    setBusy(false);
  };
  return (
    <>
      <button type="button" aria-pressed={picked} aria-label={`Choose ${name}`} disabled={busy} onClick={() => void flip()} className="absolute right-1.5 top-1.5 grid h-11 w-11 place-items-center rounded-full bg-white text-black shadow aria-pressed:bg-(--shop-strong) aria-pressed:text-white"><svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6" fill={picked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M12 20.500S3.500 15.500 3.500 9.300A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 8.500 2.300c0 6.200-8.500 11.200-8.500 11.200Z" /></svg></button>
      {error && <p role="alert" className="mt-1 text-[15px] font-semibold">{error}</p>}
    </>
  );
}
