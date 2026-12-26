import type { ReactNode } from "react";
import { Logo, Tile } from "@/components/ui";
import { appUrl } from "@/lib/shop-url";
import type { Goods, Stall } from "@/modules/marketplace/service";

export const page = "mx-auto w-full max-w-[84rem] px-4 md:px-8";
const Glass = () => <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.3 15.3 20 20" /></svg>;

/** Around every marketplace page. `search` puts the search box in the header, for pages that do not open with one. */
export function Market({ search, q = "", children }: { search?: boolean; q?: string; children: ReactNode }) {
  const link = "whitespace-nowrap px-3 py-2.5 font-medium hover:text-bronze-deep";
  const foot = [["/shops", "Shops"], ["/find", "Everything on sale"], ["/sell", "Sell on EKI"], [appUrl(), "Your orders"], ["/credits", "Credits"]] as const;
  return (
    <div className="flex min-h-dvh flex-col">
      <header className={`${page} flex flex-wrap items-center gap-x-2 gap-y-3 py-4`}>
        <Logo />
        {search && (
          <form action="/find" role="search" className="relative order-last w-full md:order-none md:ml-6 md:w-auto md:max-w-xl md:flex-1">
            <input type="search" name="q" defaultValue={q} maxLength={100} aria-label="Search EKI" placeholder="Search every shop" className="input pr-14" />
            <button aria-label="Search" className="absolute inset-y-0 right-0 grid w-12 place-items-center bg-bronze-deep text-white hover:bg-ink"><Glass /></button>
          </form>
        )}
        <nav aria-label="EKI" className="-mr-3 ml-auto flex items-center md:mr-0">
          <a className={`${link} max-sm:hidden`} href="/shops">Shops</a>
          <a className={`${link} max-md:hidden`} href="/find">Everything on sale</a>
          <a className={`${link} sm:mr-3`} href={appUrl()}><span className="sm:hidden">Account</span><span className="max-sm:hidden">Your account</span></a>
          <a className="btn max-md:order-first max-md:px-4" href="/sell">Open a free shop</a>
        </nav>
      </header>
      {children}
      <footer className="mt-auto pt-20 md:pt-28">
        <div className="bg-ink text-white">
          <div className={`${page} flex flex-wrap items-end justify-between gap-x-16 gap-y-10 py-14 md:py-20`}>
            <div><Logo light className="h-12" /><p className="mt-5 font-display text-2xl">Your market. Your world.</p></div>
            <ul className="grid gap-x-12 gap-y-1 sm:grid-flow-col sm:grid-rows-3">
              {foot.map(([href, text]) => <li key={href}><a href={href} className="inline-block py-1.5 hover:text-bronze">{text}</a></li>)}
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}

export const Demo = ({ className = "" }: { className?: string }) => <span className={`bg-gold px-2.5 py-1.5 text-sm font-medium leading-none text-ink ${className}`}>Demo</span>;

/** One product, whichever shop sells it. */
export function GoodsCard({ g, first }: { g: Goods; first?: boolean }) {
  return (
    <article className="group relative flex h-full flex-col">
      <div className="relative aspect-square overflow-hidden bg-sheet">
        {/* Most product photos have a white ground. Multiplying lets the tile show through it. */}
        {g.image ? <img src={g.image} alt="" loading={first ? "eager" : "lazy"} className="h-full w-full object-cover mix-blend-multiply transition-transform duration-500 group-hover:scale-[1.06] motion-reduce:transition-none" /> : <Tile name={g.name} className="h-full w-full" />}
        <span className="absolute left-3 top-3 flex gap-1.5">{g.demo && <Demo />}{g.soldOut && <span className="bg-white px-2.5 py-1.5 text-sm font-medium leading-none">Sold out</span>}</span>
        <span aria-hidden className="absolute inset-x-0 bottom-0 translate-y-[102%] bg-ink py-3 text-center font-medium text-white transition-transform duration-300 group-focus-within:translate-y-0 group-hover:translate-y-0 motion-reduce:transition-none">View product</span>
      </div>
      <p className="mt-4 truncate text-[15px] text-soft">{g.shop}</p>
      <h3 className="mt-0.5 line-clamp-2 break-words text-lg !leading-snug !tracking-normal group-hover:text-bronze-deep"><a href={g.href} className="after:absolute after:inset-0">{g.name}</a></h3>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-lg tabular-nums">{g.price}{g.was && <><span className="sr-only">was</span><s className="text-[15px] text-soft">{g.was}</s></>}</p>
    </article>
  );
}
export const GoodsGrid = ({ goods, cols = "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" }: { goods: Goods[]; cols?: string }) => (
  <ul className={`grid gap-x-3.5 gap-y-9 md:gap-x-6 md:gap-y-12 ${cols}`}>{goods.map((g, i) => <li key={g.id} className="min-w-0"><GoodsCard g={g} first={i < 4} /></li>)}</ul>
);

/** A shop shown by three of its goods, over a line in its own colour. */
export function StallCard({ s }: { s: Stall }) {
  return (
    <article className="group relative flex h-full flex-col">
      <div className="grid grid-cols-3 grid-rows-2 gap-1.5 overflow-hidden border-b-4 pb-1.5" style={{ borderColor: s.color }}>
        {[0, 1, 2].map((i) => {
          const image = s.images[i], box = i ? "aspect-square" : "col-span-2 row-span-2 h-full";
          return image
            ? <span key={i} className={`relative overflow-hidden bg-sheet ${box}`}><img src={image.src} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover mix-blend-multiply transition-transform duration-500 group-hover:scale-[1.05] motion-reduce:transition-none" /></span>
            : <Tile key={i} color={s.color} name={s.name} className={`opacity-20 ${box}`} />;
        })}
      </div>
      <div className="pt-5">
        <h3 className="flex items-center gap-3 text-2xl group-hover:text-bronze-deep"><a href={s.href} className="min-w-0 truncate after:absolute after:inset-0">{s.name}</a>{s.demo && <Demo className="tracking-normal" />}</h3>
        <p className="mt-1 text-soft">{[s.category, s.place].filter(Boolean).join(", ")}</p>
        {s.about && <p className="mt-1.5 line-clamp-2">{s.about}</p>}
      </div>
    </article>
  );
}
export const Stalls = ({ stalls }: { stalls: Stall[] }) => <ul className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{stalls.map((s) => <li key={s.id} className="min-w-0"><StallCard s={s} /></li>)}</ul>;
