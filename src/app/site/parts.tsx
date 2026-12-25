import type { CSSProperties, ReactNode } from "react";
import { Logo, Tile } from "@/components/ui";
import { appUrl } from "@/lib/shop-url";
import type { Goods, Stall } from "@/modules/marketplace/service";

export const page = "mx-auto w-full max-w-7xl px-4 md:px-8";
const Glass = () => <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.3 15.3 20 20" /></svg>;

/** Around every marketplace page. `search` puts the search box in the header, for pages that do not open with one. */
export function Market({ search, q = "", children }: { search?: boolean; q?: string; children: ReactNode }) {
  const link = "whitespace-nowrap rounded-full px-3 py-2.5 font-medium hover:bg-sheet";
  return (
    <div className="flex min-h-dvh flex-col">
      <header className={`${page} flex flex-wrap items-center gap-x-2 gap-y-3 py-3.5`}>
        <Logo />
        {search && (
          <form action="/find" role="search" className="relative order-last w-full md:order-none md:ml-6 md:w-auto md:max-w-xl md:flex-1">
            <input type="search" name="q" defaultValue={q} maxLength={100} aria-label="Search EKI" placeholder="Search every shop" className="min-h-12 w-full rounded-full border-2 border-line bg-white pl-5 pr-14 focus:border-cobalt focus:outline-none" />
            <button aria-label="Search" className="absolute right-1 top-1 grid h-10 w-10 place-items-center rounded-full hover:bg-sheet"><Glass /></button>
          </form>
        )}
        <nav aria-label="EKI" className="-mr-2 ml-auto flex items-center">
          <a className={`${link} max-sm:hidden`} href="/shops">Shops</a>
          <a className="mx-1 whitespace-nowrap rounded-full bg-cobalt px-4 py-2.5 font-medium text-white hover:bg-cobalt-deep" href="/sell">Open a free shop</a>
          <a className={link} href={appUrl()}><span className="sm:hidden">Account</span><span className="max-sm:hidden">Your account</span></a>
        </nav>
      </header>
      {children}
      <footer className="mt-auto pt-20">
        <div className={`${page} flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-line py-9 text-soft`}>
          <Logo className="h-8" />
          <p className="mr-auto">Your market. Your world.</p>
          {[["/shops", "Shops"], ["/sell", "Sell on EKI"], [appUrl(), "Your orders"], ["/credits", "Credits"]].map(([href, text]) => <a key={href} href={href} className="py-1 underline-offset-4 hover:underline">{text}</a>)}
        </div>
      </footer>
    </div>
  );
}

export const Demo = ({ className = "" }: { className?: string }) => <span className={`rounded-full bg-mango px-2.5 py-1 text-[13px] font-semibold leading-none text-ink ${className}`}>Demo</span>;

/** One product, whichever shop sells it. */
export function GoodsCard({ g, first }: { g: Goods; first?: boolean }) {
  return (
    <article className="group relative flex h-full flex-col">
      <div className="relative aspect-square overflow-hidden rounded-[1.25rem] bg-sheet">
        {/* Most product photos have a white ground. Multiplying lets the tile show through it. */}
        {g.image ? <img src={g.image} alt="" loading={first ? "eager" : "lazy"} className="h-full w-full object-cover mix-blend-multiply transition-transform duration-300 group-hover:scale-[1.04] motion-reduce:transition-none" /> : <Tile name={g.name} className="h-full w-full" />}
        <span className="absolute left-2.5 top-2.5 flex gap-1.5">{g.demo && <Demo />}{g.soldOut && <span className="rounded-full bg-white px-2.5 py-1 text-[13px] font-semibold leading-none">Sold out</span>}</span>
      </div>
      <h3 className="mt-3 line-clamp-2 break-words text-base !font-medium !leading-snug !tracking-normal"><a href={g.href} className="after:absolute after:inset-0 after:rounded-[1.25rem]">{g.name}</a></h3>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2 font-display text-lg font-semibold tabular-nums">{g.price}{g.was && <><span className="sr-only">was</span><s className="text-sm font-normal text-soft">{g.was}</s></>}</p>
      <p className="mt-0.5 truncate text-[15px] text-soft">{g.shop}</p>
    </article>
  );
}
export const GoodsGrid = ({ goods, cols = "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" }: { goods: Goods[]; cols?: string }) => (
  <ul className={`grid gap-x-3.5 gap-y-8 md:gap-x-6 md:gap-y-11 ${cols}`}>{goods.map((g, i) => <li key={g.id} className="min-w-0"><GoodsCard g={g} first={i < 4} /></li>)}</ul>
);

/** A shop as a market stall: its own colour on the awning and its goods on the counter. */
export function StallCard({ s }: { s: Stall }) {
  return (
    <article className="group relative flex h-full flex-col" style={{ "--awning": s.color } as CSSProperties}>
      <div className="overflow-hidden rounded-t-xl bg-sheet">
        <div className="awning" />
        <div className="grid grid-cols-3 gap-2 px-3 pb-3 pt-3.5">
          {[0, 1, 2].map((i) => { const image = s.images[i]; return image ? <span key={i} className="aspect-square overflow-hidden rounded-lg bg-white"><img src={image.src} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:-translate-y-0.5 motion-reduce:transition-none" /></span> : <Tile key={i} color={s.color} name={s.name} className="aspect-square rounded-lg opacity-20" />; })}
        </div>
        <div className="h-2.5 bg-(--awning)" />
      </div>
      <div className="pt-4">
        <h3 className="flex items-center gap-2.5 text-2xl"><a href={s.href} className="min-w-0 truncate after:absolute after:inset-0">{s.name}</a>{s.demo && <Demo className="font-sans tracking-normal" />}</h3>
        <p className="mt-1 text-[15px] text-soft">{[s.category, s.place].filter(Boolean).join(", ")}</p>
        {s.about && <p className="mt-1.5 line-clamp-2">{s.about}</p>}
      </div>
    </article>
  );
}
export const Stalls = ({ stalls }: { stalls: Stall[] }) => <ul className="grid gap-x-6 gap-y-11 sm:grid-cols-2 lg:grid-cols-3">{stalls.map((s) => <li key={s.id} className="min-w-0"><StallCard s={s} /></li>)}</ul>;
