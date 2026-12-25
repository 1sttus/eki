import type { Metadata } from "next";
import { Symbol } from "@/components/ui";
import { marketUrl } from "@/lib/shop-url";
import { listStalls, newestGoods, openCategories, type Goods } from "@/modules/marketplace/service";
import { Assistant } from "./assistant";
import { GoodsGrid, Market, page, Stalls } from "./parts";

export const metadata: Metadata = {
  title: { absolute: "EKI, the market for small shops" }, description: "Buy from small shops in one place. See what is new, look through every shop, or ask for what you want.",
  alternates: { canonical: marketUrl() },
};

/** What the assistant is offered to start with, picked from what is really on sale. */
const ideasFor = (goods: Goods[]) => [...goods.slice(1, 3).map((g) => `Something like ${g.name.toLowerCase()}`), "Help me choose a gift"];

export default async function Home() {
  const [goods, stalls, categories] = await Promise.all([newestGoods(20, 4), listStalls(9, true), openCategories()]);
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

        <section className={`${page} pt-16 md:pt-28`}>
          <div className="mb-6 flex items-end justify-between gap-5 md:mb-9"><h2 className={h2}>Walk through the market</h2>{stalls.length > 0 && <a href="/shops" className="link shrink-0 py-1.5">All shops</a>}</div>
          {stalls.length ? <Stalls stalls={stalls} /> : <p className="text-lg">The first shops are setting up. <a className="link" href="/sell">Open yours</a></p>}
        </section>

        <section className="relative mx-2.5 mt-20 overflow-hidden rounded-[1.75rem] bg-cobalt text-white md:mx-4 md:mt-28 md:rounded-[2.5rem]">
          <Symbol className="ml-auto w-3/4 md:absolute md:right-0 md:top-1/2 md:w-[min(42%,30rem)] md:-translate-y-1/2" />
          <div className="px-6 pb-10 md:relative md:max-w-[56%] md:px-14 md:py-20">
            <h2 className={`${h2} leading-[1.02]`}>There is a stall here for you</h2>
            <p className="mt-4 max-w-md text-lg">Open your own shop with your name, your colours and your prices, and sell to everyone who comes to EKI.</p>
            <a href="/sell" className="mt-7 inline-flex min-h-12 items-center rounded-full bg-white px-7 font-medium text-ink hover:bg-mango">Sell on EKI</a>
          </div>
        </section>
      </main>
    </Market>
  );
}
