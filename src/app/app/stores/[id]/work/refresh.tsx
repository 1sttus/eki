"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Keeps the page current while it is open, but never while something is being typed. */
export function Refresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const look = () => { if (document.visibilityState === "visible" && !document.activeElement?.matches("input, textarea, select")) router.refresh(); };
    const timer = setInterval(look, seconds * 1000);
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", look); };
  }, [router, seconds]);
  return null;
}
