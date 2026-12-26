"use client";
import { useEffect, useRef, useState } from "react";
import { suits, type Design } from "./catalogue";
import { previews } from "./previews";

export interface Trade { key: string; name: string }
const plain = (d: Design) => !Object.keys(d.style).length;

/** How a design looks: a picture of its layout, or the real thing in miniature when its letters or colours are its own. */
export function Shot({ design, live, className = "" }: { design: Design; live?: string; className?: string }) {
  const picture = previews[design.layout];
  return (
    <span className={`relative block aspect-[4/5] w-full overflow-hidden bg-sheet ${className}`}>
      {live && !plain(design)
        ? <iframe src={live} title={`${design.name} in miniature`} loading="lazy" tabIndex={-1} aria-hidden className="pointer-events-none absolute left-0 top-0 h-[250%] w-[250%] origin-top-left scale-40 border-0 bg-white" />
        : <img src={picture.src} width={picture.width} height={picture.height} alt="" loading="lazy" className="h-full w-full object-cover object-top" />}
    </span>
  );
}

export const New = () => <span className="bg-sun px-2 py-1 text-sm font-medium leading-none text-ink">New</span>;

/** Every design èki offers, to look through by the kind of shop. Choosing one shows it on the seller's own shop before anything is saved. */
export function Vault({ designs, trades, category, chosen, saved, live, choose, open, close }: {
  designs: Design[]; trades: Trade[]; category: string; chosen: string; saved: string; live: (key: string) => string; choose: (key: string) => void; open: boolean; close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [trade, setTrade] = useState("");
  useEffect(() => { if (open) dialog.current?.showModal(); else dialog.current?.close(); }, [open]);
  const filled = trades.filter((t) => designs.some((d) => suits(d, t.key)));
  const own = filled.find((t) => t.key === category);
  const chips = [{ key: "", name: "All designs" }, ...(own ? [{ key: own.key, name: `For your shop: ${own.name}` }] : []), ...filled.filter((t) => t !== own)];
  const shown = designs.filter((d) => !trade || !d.trades.length || suits(d, trade));
  return (
    <dialog ref={dialog} onClose={close} aria-labelledby="vault-title" className="m-0 h-dvh max-h-none w-full max-w-none bg-white text-ink">
      {open && <div className="flex h-full flex-col">
        <div className="bg-ink text-white">
          <div className="mx-auto flex max-w-7xl items-start justify-between gap-5 px-5 py-5 md:py-7">
            <div><h2 id="vault-title" className="text-3xl md:text-4xl">Design vault</h2><p className="mt-1.5 max-w-xl leading-snug">Pick one to try it on your shop. Your products and words stay, and nothing changes for customers until you save.</p></div>
            <button type="button" onClick={close} className="-mr-2 min-h-11 px-2 font-medium underline underline-offset-4 hover:text-sun">Close</button>
          </div>
        </div>
        <div role="group" aria-label="Kind of shop" className="border-b border-line">
          <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-5 py-3 [scrollbar-width:thin]">
            {chips.map((c) => <button key={c.key} type="button" aria-pressed={trade === c.key} onClick={() => setTrade(c.key)} className="min-h-11 shrink-0 whitespace-nowrap bg-sheet px-4 font-medium hover:bg-mint aria-pressed:bg-ink aria-pressed:text-white">{c.name}</button>)}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-x-3 gap-y-8 px-5 py-7 md:grid-cols-3 md:gap-x-6 md:gap-y-12 lg:grid-cols-4">
            {shown.map((d) => (
              <li key={d.key}>
                <button type="button" onClick={() => choose(d.key)} aria-label={`Try ${d.name}`} aria-current={d.key === chosen} className="group block w-full text-left">
                  <Shot design={d} live={live(d.key)} className="border border-line outline-offset-2 group-hover:outline-3 group-hover:outline-market-deep group-aria-[current=true]:outline-3 group-aria-[current=true]:outline-ink" />
                  <span className="mt-3 flex flex-wrap items-center gap-2"><span className="font-display text-xl font-bold">{d.name}</span>{d.fresh && <New />}{d.key === saved && <span className="bg-mint px-2 py-1 text-sm font-medium leading-none">In use</span>}</span>
                  <span className="mt-1 line-clamp-3 text-[15px] leading-snug text-soft md:line-clamp-none">{d.about}</span>
                  <span className="mt-2 inline-block font-medium text-market-deep underline underline-offset-4 group-hover:no-underline">Try it on my shop</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>}
    </dialog>
  );
}
