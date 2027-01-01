import type { ReactNode } from "react";
import { Logo, Tile } from "@/components/ui";
import { cookies } from "next/headers";
import { BAGS, SIGNED_IN } from "@/lib/bags";
import { shopColors } from "@/lib/color";
import { appUrl } from "@/lib/shop-url";
import { listAisles, type Aisle, type Goods, type Stall } from "@/modules/marketplace/service";
import { Back, Install } from "@/components/phone";
import { CartLink, QuickAdd } from "./cart-link";
import { StoreFront } from "@/components/store-front";
import { Stripe } from "./screens";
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
 * On a phone it is an app: tabs at the foot, and one bar at the top with the way back and the search box, or `title` in its place. The landing page has the name and no way back.
 */
export async function Market({ search, q = "", category = "", tab, title, landing, children }: { landing?: boolean; search?: boolean; q?: string; category?: string; tab?: MarketTab; title?: string; children: ReactNode }) {
  const [aisles, jar] = await Promise.all([search ? listAisles() : [], cookies()]);
  const signedIn = jar.has(SIGNED_IN), home = tab === "home";
  const foot = [["/market", "The market"], ["/shops", "Shops"], ["/sell", "Sell on èki"], ["/deliver", "Deliver with èki"], [appUrl("/account"), "Your orders"], ["/policies", "Policies"], ["/credits", "Credits"]] as const;
  const top = "flex min-h-11 items-center whitespace-nowrap px-3 font-medium hover:text-market-deep";
  return (
    <div className="market flex min-h-dvh flex-col">
      <header className={`app-bar sticky z-30 md:top-0 ${home ? "max-md:-top-14" : "max-md:top-0"}`}>
        <div className="bg-white"><div className={`${page} flex flex-wrap items-center gap-x-3 gap-y-1 py-2 max-md:gap-x-1 md:gap-y-2.5 md:py-3 md:gap-x-5`}>
          {!home && !landing && <Back href="/market" className="-ml-2 md:hidden" />}
          <span className={`flex ${search && !home ? "max-md:hidden" : "max-md:h-12 max-md:items-center"}`}><Logo /></span>
          {title && <span aria-hidden className="font-display text-xl font-bold md:hidden">{title}</span>}
          {aisles.length > 0 && <button type="button" popoverTarget="aisles" className={`${top} gap-2.5 max-md:hidden md:ml-3`}><svg {...line} className="h-6 w-6"><path d="M4 8h16M4 16h16" /></svg><span className="max-lg:sr-only">All categories</span></button>}
          {search && (
            <form action="/find" role="search" className={`flex overflow-hidden rounded-full bg-sheet focus-within:outline-3 focus-within:outline-market-deep md:order-none md:w-auto md:flex-1 ${home ? "order-last w-full" : title ? "max-md:hidden" : "min-w-0 flex-1"}`}>
              {category && <input type="hidden" name="category" value={category} />}
              <input type="search" name="q" defaultValue={q} maxLength={100} aria-label="Search èki" placeholder="Search every shop" className="min-h-12 w-full min-w-0 flex-1 bg-transparent px-4 placeholder:text-soft focus:outline-none md:px-5" />
              <button aria-label="Search" className="grid w-13 place-items-center text-market-deep hover:bg-market-deep hover:text-white"><Glass /></button>
            </form>
          )}
          <nav aria-label="èki" className="ml-auto flex items-center max-md:hidden">
            <a className={`${top} ${search ? "max-lg:hidden" : ""}`} href="/shops">Shops</a>{!search && <a className={top} href="/market">The market</a>}
            <a className={`${top} gap-2 max-md:px-2`} href={appUrl(signedIn ? "/account" : "/sign-in")}><Person /><span className="max-[359px]:sr-only">{signedIn ? "Account" : "Sign in"}</span></a>
            <CartLink initial={jar.get(BAGS)?.value ?? ""} className={`${top} gap-3.5 max-md:px-2 md:mr-3`} />
            <a className={`${top} max-md:hidden rounded-full bg-sun !px-5 hover:bg-ink hover:!text-white`} href="/sell">Sell on èki</a>
          </nav>
          {(home || landing) && <a href="/sell" className="ml-auto flex min-h-11 items-center font-medium text-market-deep underline underline-offset-4 md:hidden">Sell on èki</a>}
        </div></div>
        <Stripe />
        {aisles.length > 0 && <Aisles aisles={aisles} />}
      </header>
      {children}
      <footer className={`mt-auto ${search ? "" : "md:pt-20"}`}>
        <div className={`px-3 pb-6 md:hidden ${search ? "pt-10" : "pt-10"}`}>
          <Install />
          <ul className="mt-4 flex flex-wrap justify-center gap-x-5 text-[15px] text-soft">{foot.filter(([href]) => href !== "/shops" && href !== "/market").map(([href, text]) => <li key={href}><a href={href} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">{text}</a></li>)}</ul>
        </div>
        <div className="bg-ink text-white max-md:hidden">
          <Stripe className="h-3" />
          <div className={`${page} flex flex-wrap items-end justify-between gap-x-16 gap-y-10 py-12 md:py-16`}>
            <div><Logo light className="h-14" /><p className="mt-8 font-display text-[clamp(3rem,6vw,5rem)] leading-none">Your market. Your world.</p></div>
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

export const Demo = ({ className = "" }: { className?: string }) => <span className={`rounded-full bg-sun px-2.5 py-1 text-sm font-medium leading-none text-ink ${className}`}>Demo</span>;

/** One product, whichever shop sells it. `big` is the one a list opens with, and `onSun` is for the yellow ground. */
export function GoodsCard({ g, first, big, onSun }: { g: Goods; first?: boolean; big?: boolean; onSun?: boolean }) {
  const quiet = onSun ? "text-ink" : "text-soft";
  return (
    <article className="group relative flex h-full flex-col">
      <div className={`relative overflow-hidden rounded-2xl bg-mint ${big ? "aspect-square md:aspect-auto md:min-h-0 md:flex-1" : "aspect-square"}`}>
        {g.image ? <img src={big ? g.image.replace("w=480", "w=960") : g.image} alt="" loading={first ? "eager" : "lazy"} className={`h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:transition-none ${big ? "absolute inset-0" : ""} ${g.soldOut ? "opacity-50" : ""}`} /> : <Tile color="#E3F6EA" name={g.name} className="h-full w-full" />}
        <span className="absolute left-2.5 top-2.5 flex gap-1.5">{g.off > 0 && <span className="rounded-full bg-red px-2.5 py-1 text-sm font-semibold leading-none text-white">{g.off}% off</span>}{g.demo && <Demo />}</span>
      </div>
      <div className="flex items-start justify-between gap-2 pt-3">
        <div className="min-w-0">
          <h3 className={`line-clamp-2 break-words !font-sans !tracking-normal group-hover:underline ${big ? "text-lg !font-medium !leading-snug md:text-2xl" : "text-[15px] !font-medium !leading-snug md:text-base"}`}><a href={g.href} className="after:absolute after:inset-0">{g.name}</a></h3>
          <p className={`mt-0.5 truncate text-[15px] ${quiet}`}>{g.shop}</p>
          <p className="mt-1 flex min-w-0 flex-wrap items-baseline gap-x-2 text-[17px] font-semibold leading-tight tabular-nums">{g.price}{g.was && <><span className="sr-only">was</span><s className={`text-[15px] font-normal ${quiet}`}>{g.was}</s></>}</p>
          {(g.soldOut || g.left) && <p className={`mt-0.5 text-[15px] font-medium ${onSun ? "" : "text-red"}`}>{g.soldOut ? "Sold out" : `Only ${g.left} left`}</p>}
        </div>
        {!g.soldOut && !g.choose && <QuickAdd store={g.store} product={g.id} name={g.name} stock={g.stock} />}
      </div>
    </article>
  );
}
export const GoodsGrid = ({ goods, lead, cols = "grid-cols-2 md:grid-cols-4 xl:grid-cols-5" }: { goods: Goods[]; lead?: boolean; cols?: string }) => (
  <ul className={`grid gap-x-3 gap-y-7 md:gap-x-5 md:gap-y-10 ${cols}`}>{goods.map((g, i) => <li key={g.id} className={`min-w-0 ${lead && !i ? "col-span-2 md:row-span-2" : ""}`}><GoodsCard g={g} first={i < 5} big={lead && !i} /></li>)}</ul>
);

/** A shop as an online store: its picture, its sign and its address. */
export function StallCard({ s }: { s: Stall }) {
  const { onColor } = shopColors(s.color);
  return (
    <article className="group relative flex h-full flex-col">
      <div className="overflow-hidden rounded-[1.4rem]"><StoreFront picture={s.picture} name={s.name} color={s.color} images={s.images.map((i) => i.src)} className="block aspect-[16/10] w-full transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:transition-none" /></div>
      <div className="flex items-start gap-3.5 pt-4">
        <span aria-hidden className="grid h-13 w-13 shrink-0 place-items-center overflow-hidden rounded-full border border-line text-xl font-semibold" style={s.logo ? undefined : { background: s.color, color: onColor }}>{s.logo ? <img src={s.logo} alt="" loading="lazy" className="h-full w-full object-contain p-1.5" /> : [...s.name][0]?.toUpperCase()}</span>
        <div className="min-w-0">
          <h3 className="flex items-center gap-3 text-[1.7rem] group-hover:text-market-deep md:text-[1.9rem]"><a href={s.href} className="min-w-0 truncate py-0.5 after:absolute after:inset-0">{s.name}</a>{s.demo && <Demo className="font-sans tracking-normal" />}</h3>
          <p className="truncate text-market-deep">{s.address}</p>
          <p className="mt-0.5 text-soft">{[s.category, s.place].filter(Boolean).join(", ")}</p>
        </div>
      </div>
    </article>
  );
}
export const Stalls = ({ stalls }: { stalls: Stall[] }) => <ul className="grid gap-x-5 gap-y-10 sm:grid-cols-2 md:gap-y-14 lg:grid-cols-3">{stalls.map((s) => <li key={s.id} className="min-w-0"><StallCard s={s} /></li>)}</ul>;
