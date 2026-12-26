import type { Metadata } from "next";
import { addressParts, appUrl, marketUrl } from "@/lib/shop-url";
import { listStalls, newestGoods, openCategories, type Goods } from "@/modules/marketplace/service";
import { previews } from "@/modules/storefront/previews";
import { Assistant } from "./assistant";
import { ClaimAddress } from "./free-shop";
import { Showcase, type Shown } from "./showcase";
import { GoodsGrid, Market, page, Stalls } from "./parts";

export const metadata: Metadata = {
  title: { absolute: "EKI, the market for small shops" }, description: "Buy from small shops in one place. See what is new, look through every shop, or ask for what you want.",
  alternates: { canonical: marketUrl() },
};

/** What the assistant is offered to start with, picked from what is really on sale. */
const ideasFor = (goods: Goods[]) => [...goods.slice(1, 3).map((g) => `Something like ${g.name.toLowerCase()}`), "Help me choose a gift"];

const reasons = [
  ["Seen across the whole market", "Your products show up in EKI's front page, search and AI helper."],
  ["A design made for your trade", "Fashion, food, cakes, gadgets and more. Change it any day."],
  ["Orders in one place", "Stock, customers, payments and receipts, all from your phone."],
  ["An address to share", "Put it on WhatsApp, Instagram and your shop sign."],
] as const;

/** A picture for each kind of shop. */
const pictures: Record<string, string> = { fashion: "bags-7", beauty: "glow-1", food: "dish-1", bakery: "bake-1", groceries: "fresh-1", electronics: "tech-1", home: "lounge-1", health: "care-1", crafts: "gallery-3", general: "kitchen-14" };

const Badge = ({ className }: { className: string }) => (
  <a href="#free" aria-label="Open your shop free on EKI" className={`group grid place-items-center rounded-full bg-[#ab9774] text-ink hover:bg-white ${className}`}>
    <svg viewBox="0 0 120 120" aria-hidden className="turn col-start-1 row-start-1 h-full w-full">
      <path id="badge-ring" d="M60 60m-45 0a45 45 0 1 1 90 0a45 45 0 1 1-90 0" fill="none" />
      <text className="fill-current text-[13.5px] font-medium"><textPath href="#badge-ring" textLength="276">Your own shop, free. Your own address.</textPath></text>
    </svg>
    <svg viewBox="0 0 24 24" aria-hidden className="col-start-1 row-start-1 h-8 w-8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v16M6 14l6 6 6-6" /></svg>
  </a>
);

export default async function Home() {
  const [goods, stalls, categories] = await Promise.all([newestGoods(8, 2), listStalls(9, true), openCategories()]);
  // One from each of several shops, for the tall picture.
  const shown = [...new Map(goods.filter((g) => g.image).reverse().map((g) => [g.shop, g])).values()].reverse().slice(0, 5)
    .map(({ id, name, price, shop, href, image }): Shown => ({ id, name, price, shop, href, image: image!.replace("w=480", "w=960") }));
  const h2 = "text-[clamp(1.9rem,4.6vw,2.75rem)]";
  const box = "flex flex-col gap-x-6 px-6 pt-7 md:px-10 md:pt-9";
  const [seen, design, orders, address] = reasons;
  return (
    <Market>
      <main>
        <section className="relative overflow-hidden bg-ink text-white">
          <div className={`${page} relative grid gap-10 py-12 md:py-16 ${shown.length ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)_9.5rem] lg:gap-8 lg:py-0" : "lg:py-24"}`}>
            <div className="relative z-10 min-w-0 self-center lg:py-20">
              <h1 className="text-[clamp(2.9rem,8vw,6.25rem)] !font-normal leading-[0.97] tracking-[-0.03em] lg:-mr-52">What are you shopping for today?</h1>
              <div className="mt-8 max-w-xl lg:mt-11"><Assistant ideas={ideasFor(goods)} /></div>
            </div>
            {shown.length > 0 && <Showcase goods={shown} />}
            <Badge className="absolute right-4 top-4 h-36 w-36 max-lg:hidden lg:right-8 lg:top-20" />
          </div>
        </section>

        <a href="#free" className="block bg-bronze px-4 py-5 text-ink hover:bg-gold">
          <span className="mx-auto flex max-w-5xl items-center justify-between gap-5 md:justify-center md:gap-9">
            <span className="font-display text-xl font-medium leading-snug md:text-2xl">Get your store space on EKI for free, with your own URL</span>
            <span className="shrink-0 border border-ink px-5 py-2 font-medium">See how</span>
          </span>
        </a>

        {categories.length > 0 && (
          <nav aria-label="Kinds of shop" className={`${page} pt-14 md:pt-20`}>
            <ul className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:gap-5 md:px-0">
              {categories.map((c) => (
                <li key={c.key} className="w-40 shrink-0 snap-start md:w-52 lg:min-w-44 lg:flex-1">
                  <a href={`/find?category=${c.key}`} className="group relative block aspect-[3/4] overflow-hidden bg-sheet text-white">
                    <img src={`/demo/${pictures[c.key] ?? "kitchen-14"}.webp`} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none" />
                    <span aria-hidden className="absolute inset-0 bg-linear-to-t from-ink/85 via-ink/15 to-transparent" />
                    <span className="absolute inset-x-3 bottom-4 text-center font-display text-xl font-medium leading-tight underline-offset-4 group-hover:underline">{c.name}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {goods.length > 0 && (
          <section className={`${page} pt-16 md:pt-24`}>
            <div className="mb-7 flex items-end justify-between gap-5 md:mb-10"><h2 className={h2}>Just arrived</h2><a href="/find" className="link shrink-0 py-1.5">See everything</a></div>
            <GoodsGrid goods={goods} />
          </section>
        )}

        <section id="free" aria-labelledby="free-shop-title" className={`${page} scroll-mt-4 pt-20 md:pt-28`}>
          <div className="grid gap-4 md:gap-6 lg:grid-cols-12">
            <div className="relative flex min-h-[34rem] flex-col justify-end overflow-hidden bg-ink text-white lg:col-span-7 lg:row-span-2 lg:min-h-[44rem]">
              <img src="/demo/gallery-3.webp" alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
              <div aria-hidden className="absolute inset-0 bg-linear-to-t from-ink via-ink/75 to-ink/10" />
              <div className="relative p-6 pt-48 md:p-12 md:pt-60">
                <h2 id="free-shop-title" className="max-w-xl text-[clamp(2.1rem,5.5vw,3.5rem)] leading-[1.05]">Get your shop space on EKI, free, with your own web address</h2>
                <div className="mt-7"><ClaimAddress around={addressParts()} signUp={appUrl("/sign-up")} /></div>
              </div>
            </div>
            <div className={`${box} overflow-hidden bg-mint sm:flex-row lg:col-span-5`}>
              <div className="sm:flex-1 sm:pb-9"><h3 className="text-[1.75rem]">{design[0]}</h3><p className="mt-2 text-soft">{design[1]}</p><a href="/sell#designs" className="btn-quiet mt-6">See the designs</a></div>
              <img src={previews.runway.src} width={previews.runway.width} height={previews.runway.height} alt="" loading="lazy" className="mx-auto mt-6 h-64 w-52 shrink-0 self-end border-x-4 border-t-4 border-ink object-cover object-top sm:mt-0" />
            </div>
            <div className={`${box} overflow-hidden bg-cream sm:flex-row sm:!pr-0 sm:!pt-0 [&>div]:sm:pt-9 lg:col-span-5`}>
              <div className="pb-7 sm:flex-1 sm:pb-9"><h3 className="text-[1.75rem]">{seen[0]}</h3><p className="mt-2 text-soft">{seen[1]}</p></div>
              <img src="/demo/bags-3.webp" alt="" loading="lazy" className="-mx-6 h-72 max-w-none shrink-0 object-cover max-sm:w-[calc(100%+3rem)] sm:mx-0 sm:h-full sm:w-60" />
            </div>
            {[orders, address].map(([title, text]) => <div key={title} className={`${box} bg-mist pb-7 md:pb-9 lg:col-span-6`}><h3 className="text-[1.75rem]">{title}</h3><p className="mt-2 text-soft">{text}</p></div>)}
          </div>
        </section>

        <section className={`${page} pt-20 md:pt-28`}>
          <div className="mb-7 flex items-end justify-between gap-5 md:mb-10"><h2 className={h2}>Walk through the market</h2>{stalls.length > 0 && <a href="/shops" className="link shrink-0 py-1.5">All shops</a>}</div>
          {stalls.length ? <Stalls stalls={stalls} /> : <p className="text-lg">The first shops are setting up. <a className="link" href="/sell">Open yours</a></p>}
        </section>
      </main>
    </Market>
  );
}
