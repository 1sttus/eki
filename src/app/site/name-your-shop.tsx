"use client";
import { useState } from "react";
import { Weave } from "@/components/ui";
import { suggestSlug } from "@/modules/stores/slug";

const dyes = ["#1D2FB8", "#0B7043", "#B3186D", "#C2410C", "#6D28B8", "#0E6E8C"];
const dyeFor = (slug: string) => dyes[[...slug].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0) % dyes.length]!;

export function NameYourShop({ base, signUp }: { base: string; signUp: string }) {
  const [name, setName] = useState("");
  const slug = suggestSlug(name);
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-8 md:grid-cols-[1.1fr_1fr] md:pb-24 md:pt-14">
      <div>
        <h1 className="text-[clamp(2.75rem,9vw,5.25rem)] font-extrabold leading-[0.95] tracking-[-0.03em]">Put your shop where the world can find it</h1>
        <p className="mt-6 max-w-md text-xl text-soft">Name it, dress it in your colours and share one address with every customer.</p>
        <form action={signUp} className="mt-8 max-w-md">
          <label htmlFor="shop" className="mb-1.5 block font-semibold">What is your shop called?</label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input id="shop" name="shop" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="organization" placeholder="Mama Tega Fabrics" className="input" />
            <button className="btn shrink-0">Open your shop</button>
          </div>
        </form>
      </div>
      <div className="relative mx-auto w-full max-w-md pt-16" aria-hidden>
        {[22, 58].map((left) => (
          <div key={left} className="absolute top-0 h-20 w-[20%] rounded-t-full border-[10px] border-b-0 border-ink" style={{ left: `${left}%` }} />
        ))}
        <div className="relative">
          <Weave color={slug ? dyeFor(slug) : undefined} scale={1.35} className="aspect-[5/4] w-full rounded-lg rounded-t-sm" />
          <div className="absolute inset-x-0 top-0 h-3 rounded-t-sm bg-ink" />
          <div key={slug ? "named" : "empty"} className="swing absolute left-1/2 top-3 -ml-[42%] w-[84%]">
            <div className="mx-auto h-10 w-0.5 bg-ink" />
            <div className="rounded-md bg-white px-5 pb-5 pt-3 shadow-[0_6px_0_#12163a]">
              <div className="mx-auto mb-3 h-3 w-3 rounded-full bg-ink" />
              <p className="truncate font-display text-2xl font-bold">{name.trim() || "Your shop"}</p>
              <p className="break-all text-lg text-soft">{slug || "your-shop"}.{base}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
