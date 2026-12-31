"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { saveBag, useReady } from "@/lib/use-bags";
import { changeMind, payNow, requestRefund, sendRider, sentMoney } from "@/modules/orders/actions";
import { customerAsks, customerStops } from "@/modules/delivery/actions";

/** Looks again every few seconds while a payment is being confirmed. */
export function Watch() {
  const router = useRouter();
  useEffect(() => {
    let left = 24;
    const timer = setInterval(() => (left-- > 0 ? router.refresh() : clearInterval(timer)), 5000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}

/** The bag is kept by the shop's pages, so it is emptied here once its order exists, and not each time the order is looked at. */
export function EmptyBag({ storeId }: { storeId: string }) {
  useEffect(() => {
    if (window.location.hash !== "#placed") return;
    saveBag(storeId, {});
    history.replaceState(history.state, "", window.location.pathname);
  }, [storeId]);
  return null;
}

function useWork() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (work: () => Promise<{ go?: string; error?: string } | void>) => {
    setBusy(true);
    setError("");
    try {
      const done = await work();
      if (done?.go) return window.location.assign(done.go);
      if (done?.error) setError(done.error);
    } catch {
      setError("No connection. Check your internet and try again.");
    }
    setBusy(false);
  };
  return { busy, error, run };
}

export function PayButton({ orderKey, label, quiet }: { orderKey: string; label: string; quiet: boolean }) {
  const { busy, error, run } = useWork();
  return <div className="mt-6">{error && <p role="alert" className="mb-3 font-semibold">{error}</p>}<button type="button" disabled={busy} onClick={() => void run(() => payNow(orderKey))} className={quiet ? "shop-btn-quiet" : "shop-btn"}>{busy ? "Opening Paystack" : quiet ? "I have not paid yet" : label}</button></div>;
}
export function SentButton({ orderKey }: { orderKey: string }) {
  const { busy, error, run } = useWork();
  return <div className="mt-5">{error && <p role="alert" className="mb-3 font-semibold">{error}</p>}<button type="button" disabled={busy} onClick={() => void run(() => sentMoney(orderKey))} className="shop-btn">{busy ? "One moment" : "I have sent the money"}</button></div>;
}
export function CancelButton({ orderKey, what }: { orderKey: string; what: string }) {
  const { busy, error, run } = useWork();
  const [sure, setSure] = useState(false);
  return (
    <div>
      {error && <p role="alert" className="mb-3 font-semibold">{error}</p>}
      <button type="button" disabled={busy} onClick={() => (sure ? void run(() => changeMind(orderKey)) : setSure(true))} className="shop-btn-quiet">{busy ? "Cancelling" : sure ? (what.startsWith("place") ? "Yes, let it go" : "Yes, cancel it") : what.startsWith("place") ? "Leave the line" : `Cancel this ${what}`}</button>
    </div>
  );
}

/** For an order the customer's own rider will fetch. */
export function RiderForm({ orderKey, name, phone, ready }: { orderKey: string; name: string; phone: string; ready: boolean }) {
  const { busy, error, run } = useWork();
  const [open, setOpen] = useState(!name);
  // Before the script has loaded, the browser would send the form itself: the page reloads and the details are lost.
  const loaded = useReady();
  const box = "block min-h-12 w-full rounded-[min(var(--card-r),0.8rem)] border border-(--line) bg-transparent px-3.5 py-2.5";
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="mt-2 min-h-11 font-medium underline underline-offset-4">Change rider</button>;
  return (
    <form className="mt-5 max-w-md space-y-4 rounded-(--card-r) bg-(--tile) p-5" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      void run(async () => { const done = await sendRider(orderKey, String(form.get("rider")), String(form.get("rider-phone"))); if (!done.error) setOpen(false); return done; });
    }}>
      <p>{ready ? "Your order is ready. Book your rider and tell the shop who is coming." : "Tell the shop who is coming. Send your rider once this page says the order is ready."}</p>
      {error && <p role="alert" className="font-semibold">{error}</p>}
      <div><label htmlFor="rider" className="mb-1.5 block font-medium">Rider&apos;s name</label><input id="rider" name="rider" defaultValue={name} required maxLength={80} autoComplete="off" className={box} /></div>
      <div><label htmlFor="rider-phone" className="mb-1.5 block font-medium">Rider&apos;s phone</label><input id="rider-phone" name="rider-phone" type="tel" defaultValue={phone} required maxLength={20} autoComplete="off" className={box} /></div>
      <button className="shop-btn" disabled={busy || !loaded}>{busy ? "Saving" : "Save rider"}</button>
    </form>
  );
}

/** Asks someone on èki to fetch the order. The customer pays them, not the shop. */
export function AskForm({ orderKey, people, currency }: { orderKey: string; people: { id: string; text: string }[]; currency: string }) {
  const { busy, error, run } = useWork();
  const loaded = useReady();
  const box = "block min-h-12 w-full rounded-[min(var(--card-r),0.8rem)] border border-(--line) bg-transparent px-3.5 py-2.5";
  return (
    <form className="mt-5 max-w-md space-y-4 rounded-(--card-r) bg-(--tile) p-5" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget), read = (name: string) => String(form.get(name) ?? "");
      void run(() => customerAsks(orderKey, { courier: read("courier"), fee: read("fee"), dropoff: read("dropoff"), note: read("note") }));
    }}>
      <p className="font-medium">Ask someone on èki to bring it</p>
      {error && <p role="alert" className="font-semibold">{error}</p>}
      <div><label htmlFor="courier" className="mb-1.5 block font-medium">Who?</label><select id="courier" name="courier" required defaultValue="" className={box}><option value="" disabled>Choose someone</option>{people.map((p) => <option key={p.id} value={p.id}>{p.text}</option>)}</select></div>
      <div><label htmlFor="dropoff" className="mb-1.5 block font-medium">Where should they bring it?</label><textarea id="dropoff" name="dropoff" rows={2} required minLength={5} maxLength={400} className={box} /></div>
      <div><label htmlFor="fee" className="mb-1.5 block font-medium">What you will pay them ({currency})</label><input id="fee" name="fee" inputMode="decimal" required maxLength={20} className={box} aria-describedby="fee-hint" /><p id="fee-hint" className="mt-1 text-[15px] text-(--muted)">You pay them yourself. èki does not hold this money.</p></div>
      <div><label htmlFor="trip-note" className="mb-1.5 block font-medium">Note for them (optional)</label><input id="trip-note" name="note" maxLength={300} className={box} /></div>
      <button className="shop-btn" disabled={busy || !loaded}>{busy ? "Asking" : "Ask them"}</button>
    </form>
  );
}
export function StopAsking({ orderKey }: { orderKey: string }) {
  const { busy, error, run } = useWork();
  return <div className="mt-2">{error && <p role="alert" className="font-semibold">{error}</p>}<button type="button" disabled={busy} onClick={() => void run(() => customerStops(orderKey))} className="min-h-11 font-medium underline underline-offset-4">Take this request back</button></div>;
}

/** The shop decides. This asks, and gives its reason. */
export function RefundForm({ orderKey, shop }: { orderKey: string; shop: string }) {
  const { busy, error, run } = useWork();
  const [open, setOpen] = useState(false);
  const loaded = useReady();
  if (!open) return <button type="button" disabled={!loaded} onClick={() => setOpen(true)} className="mt-6 min-h-11 font-medium underline underline-offset-4">Ask for a refund</button>;
  return (
    <form className="mt-6 max-w-md space-y-4 rounded-(--card-r) bg-(--tile) p-5" onSubmit={(event) => {
      event.preventDefault();
      const why = String(new FormData(event.currentTarget).get("why"));
      void run(async () => { const done = await requestRefund(orderKey, why); if (!done.error) setOpen(false); return done; });
    }}>
      <p>Your money is with {shop}, so they decide. They will answer you on this page.</p>
      {error && <p role="alert" className="font-semibold">{error}</p>}
      <div><label htmlFor="why" className="mb-1.5 block font-medium">What went wrong?</label><textarea id="why" name="why" rows={3} required minLength={5} maxLength={500} className="block w-full rounded-[min(var(--card-r),0.8rem)] border border-(--line) bg-transparent px-3.5 py-2.5" /></div>
      <div className="flex flex-wrap gap-3"><button className="shop-btn" disabled={busy}>{busy ? "Sending" : "Send request"}</button><button type="button" onClick={() => setOpen(false)} className="shop-btn-quiet">Close</button></div>
    </form>
  );
}
