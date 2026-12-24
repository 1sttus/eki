"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Inside the editor, redraws the shop when the owner changes something, without reloading the page. */
export function Live() {
  const router = useRouter();
  useEffect(() => {
    if (parent === window) return;
    const listen = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== parent || typeof e.data?.draft !== "string") return;
      const query = new URLSearchParams(location.search);
      for (const [name, value] of new URLSearchParams(e.data.draft)) query.set(name, value);
      if (`?${query}` !== location.search) router.replace(`${location.pathname}?${query}`, { scroll: false });
    };
    addEventListener("message", listen);
    parent.postMessage({ previewReady: true }, location.origin);
    return () => removeEventListener("message", listen);
  }, [router]);
  return null;
}
