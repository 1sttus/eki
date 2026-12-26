import type { ReactNode } from "react";
import { Logo, Tile } from "@/components/ui";
import { cookies } from "next/headers";
import { BAGS, SIGNED_IN } from "@/lib/bags";
import { appUrl } from "@/lib/shop-url";
import { listAisles, type Aisle, type Goods, type Stall } from "@/modules/marketplace/service";
import { Back, Install } from "@/components/phone";
import { CartLink, QuickAdd } from "./cart-link";
import { MarketTabs, type MarketTab } from "./tabs";

export const page = "mx-auto w-full max-w-[96rem] px-3 md:px-6";
const line = { viewBox: "0 0 24 24", "aria-hidden": true, fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const Glass = () => <svg {...line} className="h-6 w-6"><path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.3 15.3 20 20" /></svg>;
const Person = () => <svg {...line} className="h-6 w-6"><path d="M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c.6-4 3.6-6 7.5-6s6.9 2 7.5 6" /></svg>;
export const Next = () => <svg {...line} className="h-5 w-5 shrink-0"><path d="m9 5 7 7-7 7" /></svg>;
export const aisleHref = (category: string, kind?: string) => `/find?${new URLSearchParams({ category, ...(kind ? { kind } : {}) })}`;

/** Every department and what is in it, in a drawer. The browser opens and closes it, so it works before the page has loaded. */
function Aisles({ aisles }: { aisles: Aisle[] }) {
  return (
    <div id="aisles" popover="auto" className="fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-[min(24rem,90vw)] overflow-y-auto bg-white p-0 text-ink backdrop:bg-ink/60">
      <div className="sticky top-0 flex items-center justify-between bg-ink px-5 py-3 text-white"><h2 className="text-xl">All categories</h2><button type="button" popoverTarget="aisles" popoverTargetAction="hide" className="-mr-2 min-h-11 px-2 font-medium hover:text-sun">Close</button></div>
      <nav aria-label="All categories" className="p-5">
        <a href="/find" className="flex min-h-11 items-center font-medium hover:text-market-deep">Everything on the market</a>
        <ul>
          {aisles.map((a) => (
            <li key={a.key} className="mt-3 border-t border-line pt-3">
              <a href={aisleHref(a.key)} className="flex min-h-11 items-center justify-between font-display text-lg font-medium hover:text-market-deep">{a.name}<Next /></a>
              <ul>{a.kinds.map((k) => <li key={k.key}><a href={aisleHref(a.key, k.key)} className="flex min-h-11 items-center justify-between gap-3 text-soft hover:text-ink">{k.name}<span className="tabular-nums">{k.count}</span></a></li>)}</ul>
            </li>
          ))}
        </ul>
        <a href="/sell" className="btn-dark mt-6 w-full">Sell on èki</a>
      </nav>
    </div>
  );
}

/**
 * Around every marketplace page. With `search`, the header has the search box and the departments.
 * On a phone it is an app: tabs at the foot, and one bar at the top with the way back and the search box, or `title` in its place.
 */
export async function Market({ search, q = "", category = "", tab, title, children }: { search?: boolean; q?: string; category?: string; tab?: MarketTab; title?: string; children: ReactNode }) {
  const [aisles, jar] = await Promise.all([search ? listAisles() : [], cookies()]);
  const signedIn = jar.has(SIGNED_IN), home = tab === "home";
  const foot = [["/find", "Everything on sale"], ["/shops", "Shops"], ["/sell", "Sell on èki"], [appUrl("/account"), "Your orders"], ["/credits", "Credits"]] as const;
  const top = "flex min-h-11 items-center whitespace-nowrap px-3 font-medium hover:text-market-deep";
  return (
    <div className="flex min-h-dvh flex-col">
      <header className={`app-bar sticky z-30 border-b border-line bg-white md:top-0 ${home ? "max-md:-top-14" : "max-md:top-0"}`}>
        <div className={`${page} flex flex-wrap items-center gap-x-3 gap-y-1 py-2 max-md:gap-x-1 md:gap-y-2.5 md:py-3 md:gap-x-7`}>
          {!home && <Back href="/" className="-ml-2 md:hidden" />}
          <span className={`flex ${search && !home ? "max-md:hidden" : "max-md:h-12 max-md:items-center"}`}><Logo /></span>
          {title && <span aria-hidden className="font-display text-xl font-bold md:hidden">{title}</span>}
          {search && (
            <form action="/find" role="search" className={`flex border-2 border-market-deep md:order-none md:w-auto md:flex-1 ${home ? "order-last w-full" : title ? "max-md:hidden" : "min-w-0 flex-1"}`}>
              {aisles.length > 1 && (
                <select name="category" defaultValue={category} aria-label="Category" className="max-w-44 border-r border-line bg-white px-3 text-[15px] max-lg:hidden">
                  <option value="">All categories</option>
                  {aisles.map((a) => <option key={a.key} value={a.key}>{a.name}</option>)}
                </select>
              )}
              <input type="search" name="q" defaultValue={q} maxLength={100} aria-label="Search èki" placeholder="Search every shop" className="min-h-11 w-full min-w-0 flex-1 bg-white px-4 placeholder:text-soft focus:outline-none" />
              <button className="flex items-center gap-2 bg-market-deep px-4 font-medium text-white hover:bg-ink md:px-6"><Glass /><span className="max-md:sr-only">Search</span></button>
            </form>
          )}
          <nav aria-label="èki" className="ml-auto flex items-center max-md:hidden">
            {!search && <><a className={`${top} max-sm:hidden`} href="/shops">Shops</a><a className={`${top} max-sm:hidden`} href="/find">Everything on sale</a></>}
            <a className={`${top} gap-2 max-md:px-2`} href={appUrl(signedIn ? "/account" : "/sign-in")}><Person /><span className="max-[359px]:sr-only">{signedIn ? "Account" : "Sign in"}</span></a>
            <CartLink initial={jar.get(BAGS)?.value ?? ""} className={`${top} gap-3.5 max-md:px-2 md:mr-3`} />
            <a className={`${top} max-md:hidden bg-ink text-white hover:bg-market-deep hover:!text-white`} href="/sell">Sell on èki</a>
          </nav>
          {home && <a href="/sell" className="ml-auto flex min-h-11 items-center font-medium text-market-deep underline underline-offset-4 md:hidden">Sell on èki</a>}
        </div>
        {aisles.length > 0 && (
          <div className={`${page} flex items-center gap-2 pb-1.5 max-md:hidden`}>
            <button type="button" popoverTarget="aisles" className="flex min-h-11 shrink-0 items-center gap-2.5 pr-3 font-medium hover:text-market-deep"><svg {...line} className="h-6 w-6"><path d="M4 6h16M4 12h16M4 18h16" /></svg>All categories</button>
            <nav aria-label="Departments" className="min-w-0">
              <ul className="flex overflow-x-auto [scrollbar-width:none]">
                {aisles.map((a) => <li key={a.key}><a href={aisleHref(a.key)} aria-current={category === a.key ? "page" : undefined} className={`${top} aria-[current]:text-market-deep aria-[current]:underline aria-[current]:underline-offset-8`}>{a.name}</a></li>)}
                <li><a href="/shops" className={top}>Shops</a></li>
              </ul>
            </nav>
            <Aisles aisles={aisles} />
          </div>
        )}
      </header>
      {children}
      <footer className={`mt-auto ${search ? "" : "md:pt-20"}`}>
        <div className={`px-3 pb-6 md:hidden ${search ? "bg-sheet" : "pt-10"}`}>
          <Install />
          <ul className="mt-4 flex flex-wrap justify-center gap-x-5 text-[15px] text-soft">{foot.filter(([, text]) => text !== "Shops").map(([href, text]) => <li key={href}><a href={href} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">{text}</a></li>)}</ul>
        </div>
        <div className="bg-ink text-white max-md:hidden">
          <div className={`${page} flex flex-wrap items-end justify-between gap-x-16 gap-y-10 py-12 md:py-16`}>
            <div><Logo light className="h-12" /><p className="mt-5 font-display text-2xl">Your market. Your world.</p></div>
            <ul className="grid gap-x-12 gap-y-1 sm:grid-flow-col sm:grid-rows-3">
              {foot.map(([href, text]) => <li key={href}><a href={href} className="inline-block py-1.5 hover:text-sun">{text}</a></li>)}
            </ul>
          </div>
        </div>
      </footer>
      <MarketTabs active={tab} />
    </div>
  );
}

export const Demo = ({ className = "" }: { className?: string }) => <span className={`bg-sun px-2 py-1 text-sm font-medium leading-none text-ink ${className}`}>Demo</span>;

/** One product, whichever shop sells it. */
export function GoodsCard({ g, first }: { g: Goods; first?: boolean }) {
  return (
    <article className="group relative flex h-full flex-col bg-white hover:outline-2 hover:outline-market-deep">
      <div className="relative aspect-square overflow-hidden bg-white">
        {g.image ? <img src={g.image} alt="" loading={first ? "eager" : "lazy"} className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none ${g.soldOut ? "opacity-50" : ""}`} /> : <Tile name={g.name} className="h-full w-full" />}
        <span className="absolute left-0 top-0 flex">{g.off > 0 && <span className="bg-red px-2 py-1 text-sm font-semibold leading-none text-white">{g.off}% off</span>}{g.demo && <Demo />}</span>
      </div>
      <div className="flex flex-1 flex-col px-2.5 pb-3 pt-2 md:px-3">
        <h3 className="line-clamp-2 break-words text-[15px] !font-normal !leading-snug !tracking-normal group-hover:underline md:text-base"><a href={g.href} className="after:absolute after:inset-0">{g.name}</a></h3>
        <p className="mt-0.5 truncate text-[15px] text-soft">{g.shop}</p>
        {(g.soldOut || g.left) && <p className="text-[15px] font-medium text-red">{g.soldOut ? "Sold out" : `Only ${g.left} left`}</p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-1.5">
          <p className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-lg font-semibold leading-tight tabular-nums md:text-xl">{g.price}{g.was && <><span className="sr-only">was</span><s className="text-[15px] font-normal text-soft">{g.was}</s></>}</p>
          {!g.soldOut && !g.choose && <QuickAdd store={g.store} product={g.id} name={g.name} stock={g.stock} />}
        </div>
      </div>
    </article>
  );
}
export const GoodsGrid = ({ goods, cols = "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6" }: { goods: Goods[]; cols?: string }) => (
  <ul className={`grid gap-2 md:gap-3 ${cols}`}>{goods.map((g, i) => <li key={g.id} className="min-w-0"><GoodsCard g={g} first={i < 6} /></li>)}</ul>
);

/** A shop shown by three of its goods, over a line in its own colour. */
export function StallCard({ s }: { s: Stall }) {
  return (
    <article className="group relative flex h-full flex-col bg-white p-3">
      <div className="grid grid-cols-3 grid-rows-2 gap-1.5 overflow-hidden border-b-4 pb-1.5" style={{ borderColor: s.color }}>
        {[0, 1, 2].map((i) => {
          const image = s.images[i], box = i ? "aspect-square" : "col-span-2 row-span-2 h-full";
          return image
            ? <span key={i} className={`relative overflow-hidden bg-sheet ${box}`}><img src={image.src} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover mix-blend-multiply transition-transform duration-500 group-hover:scale-[1.05] motion-reduce:transition-none" /></span>
            : <Tile key={i} color={s.color} name={s.name} className={`opacity-20 ${box}`} />;
        })}
      </div>
      <div className="pt-3">
        <h3 className="flex items-center gap-3 text-2xl group-hover:text-market-deep"><a href={s.href} className="min-w-0 truncate after:absolute after:inset-0">{s.name}</a>{s.demo && <Demo className="tracking-normal" />}</h3>
        <p className="mt-1 text-soft">{[s.category, s.place].filter(Boolean).join(", ")}</p>
        {s.about && <p className="mt-1.5 line-clamp-2">{s.about}</p>}
      </div>
    </article>
  );
}
export const Stalls = ({ stalls }: { stalls: Stall[] }) => <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{stalls.map((s) => <li key={s.id} className="min-w-0"><StallCard s={s} /></li>)}</ul>;
