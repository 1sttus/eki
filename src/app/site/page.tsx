import type { Metadata } from "next";
import { addressParts, appUrl, marketUrl } from "@/lib/shop-url";
import { listStalls, newestGoods, openCategories, type Goods } from "@/modules/marketplace/service";
import { previews } from "@/modules/storefront/previews";
import { Assistant } from "./assistant";
import { ClaimAddress } from "./free-shop";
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

export default async function Home() {
  const [goods, stalls, categories] = await Promise.all([newestGoods(8, 2), listStalls(9, true), openCategories()]);
  // One from each of several shops, for the pictures beside the question.
  const window = [...new Map(goods.filter((g) => g.image).reverse().map((g) => [g.shop, g])).values()].reverse().slice(0, 4);
  const h2 = "text-[clamp(1.9rem,5.5vw,3.1rem)]";
  return (
    <Market>
      <main>
        <section className="relative mx-2.5 rounded-[1.75rem] bg-mango md:mx-4 md:rounded-[2.5rem]">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 pb-6 pt-9 md:px-10 md:pb-12 md:pt-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center lg:gap-14">
            <div className="min-w-0">
              <h1 className="mb-6 max-w-2xl text-[clamp(2.5rem,9.5vw,4.9rem)] leading-[0.98] tracking-[-0.045em] md:mb-8">What are you shopping for today?</h1>
              <Assistant ideas={ideasFor(goods)} />
            </div>
            {window.length > 0 && (
              <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0 lg:grid lg:grid-cols-2 lg:gap-4 lg:overflow-visible">
                {window.map((g, i) => (
                  <li key={g.id} className={`relative w-40 shrink-0 md:w-52 lg:w-auto ${["", "lg:translate-y-8", "", "lg:translate-y-8"][i]}`}>
                    <a href={g.href} className="group block overflow-hidden rounded-[1.5rem] bg-white" aria-label={`${g.name}, ${g.price}, from ${g.shop}`}>
                      <img src={g.image!} alt="" fetchPriority={i < 2 ? "high" : undefined} className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none" />
                      <span className="absolute bottom-2.5 left-2.5 rounded-full bg-ink px-3 py-1.5 font-display text-[15px] font-semibold leading-none tabular-nums text-white">{g.price}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <a href="#free" className="mx-2.5 mt-2.5 flex items-center justify-between gap-4 rounded-[1.75rem] bg-cobalt px-5 py-4 text-white hover:bg-cobalt-deep md:mx-4 md:mt-4 md:justify-center md:gap-7 md:rounded-full md:py-3">
          <span className="font-display text-lg font-semibold leading-snug">Get your store space on EKI for free, with your own URL</span>
          <span className="shrink-0 rounded-full bg-white px-5 py-2.5 font-medium text-ink">See how</span>
        </a>

        {categories.length > 0 && (
          <nav aria-label="Kinds of shop" className={`${page} pt-8 md:pt-16`}>
            <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
              {categories.map((c) => <li key={c.key}><a href={`/find?category=${c.key}`} className="flex min-h-12 items-center whitespace-nowrap rounded-full bg-sheet px-5 font-display font-medium hover:bg-ink hover:text-white">{c.name}</a></li>)}
            </ul>
          </nav>
        )}

        {goods.length > 0 && (
          <section className={`${page} pt-12 md:pt-16`}>
            <div className="mb-6 flex items-end justify-between gap-5 md:mb-9"><h2 className={h2}>Just arrived</h2><a href="/find" className="link shrink-0 py-1.5">See everything</a></div>
            <GoodsGrid goods={goods} />
          </section>
        )}

        <section id="free" aria-labelledby="free-shop-title" className="mx-2.5 scroll-mt-4 mt-16 overflow-hidden rounded-[1.75rem] bg-cobalt text-white md:mx-4 md:mt-24 md:rounded-[2.5rem]">
          <div className="mx-auto grid max-w-7xl gap-x-12 px-5 pt-10 md:px-10 md:pt-16 lg:grid-cols-[1.2fr_1fr]">
            <div className="min-w-0 pb-10 md:pb-16">
              <h2 id="free-shop-title" className="max-w-2xl text-[clamp(2.2rem,7.5vw,4.1rem)] leading-[0.99] tracking-[-0.045em]">Get your shop space on EKI, free, with your own web address</h2>
              <div className="mt-8"><ClaimAddress around={addressParts()} signUp={appUrl("/sign-up")} /></div>
              <dl className="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2">
                {reasons.map(([title, text]) => <div key={title}><dt className="font-display text-xl font-semibold leading-tight">{title}</dt><dd className="mt-1.5 max-w-xs">{text}</dd></div>)}
              </dl>
              <a href="/sell" className="mt-8 inline-block py-1 font-medium underline decoration-2 underline-offset-4 hover:text-mango">See the shop designs</a>
            </div>
            <div aria-hidden className="relative -mx-5 h-72 sm:h-96 md:-mx-10 lg:mx-0 lg:h-auto lg:min-h-[34rem]">
              {([["oven", "left-[2%] top-16 -rotate-6"], ["runway", "right-[2%] top-16 rotate-6"], ["grill", "left-1/2 top-0 -translate-x-1/2"]] as const).map(([key, place]) => (
                <img key={key} src={previews[key].src} width={previews[key].width} height={previews[key].height} alt="" loading="lazy" className={`absolute h-auto w-[44%] max-w-[17rem] rounded-[1.5rem] border-[6px] border-ink lg:w-[56%] ${place}`} />
              ))}
            </div>
          </div>
        </section>

        <section className={`${page} pt-16 md:pt-28`}>
          <div className="mb-6 flex items-end justify-between gap-5 md:mb-9"><h2 className={h2}>Walk through the market</h2>{stalls.length > 0 && <a href="/shops" className="link shrink-0 py-1.5">All shops</a>}</div>
          {stalls.length ? <Stalls stalls={stalls} /> : <p className="text-lg">The first shops are setting up. <a className="link" href="/sell">Open yours</a></p>}
        </section>
      </main>
    </Market>
  );
}
