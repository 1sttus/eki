"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { changeMind, payNow, sentMoney } from "@/modules/orders/actions";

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
export function CancelButton({ orderKey }: { orderKey: string }) {
  const { busy, error, run } = useWork();
  const [sure, setSure] = useState(false);
  return (
    <div>
      {error && <p role="alert" className="mb-3 font-semibold">{error}</p>}
      <button type="button" disabled={busy} onClick={() => (sure ? void run(() => changeMind(orderKey)) : setSure(true))} className="shop-btn-quiet">{busy ? "Cancelling" : sure ? "Yes, cancel it" : "Cancel this order"}</button>
    </div>
  );
}
