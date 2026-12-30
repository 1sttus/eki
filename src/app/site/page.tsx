import type { Metadata } from "next";
import { addressParts, appUrl, marketUrl } from "@/lib/shop-url";
import { listAisles, listStalls, searchGoods, type Goods } from "@/modules/marketplace/service";
import { Assistant } from "./assistant";
import { ClaimAddress } from "./free-shop";
import { aisleHref, GoodsCard, GoodsGrid, Market, page, Stalls } from "./parts";
import { Accent, Street, type Front } from "./street";

export const metadata: Metadata = {
  title: { absolute: "èki, the market for small shops" }, description: "Buy from small shops in one place. See everything on sale, look by category, or ask for what you want.",
  alternates: { canonical: marketUrl() },
};

/** What the assistant is offered to start with, picked from what is really on sale. */
const ideasFor = (goods: Goods[]) => [...goods.slice(1, 3).map((g) => `Something like ${g.name.toLowerCase()}`), "Help me choose a gift"];
/** One is shown at four times the size, so this fills rows of two, four and five. */
const SHOWN = 37;

export default async function Home() {
  const [{ goods, total }, { goods: offers }, aisles, stalls] = await Promise.all([searchGoods({ limit: SHOWN }), searchGoods({ offer: true, ready: true, limit: 12 }), listAisles(), listStalls(60, true)]);
  // The street has one thing from each of several shops. What stands there does not lead the list below as well.
  const windows = [...new Map(goods.filter((g) => g.image && !g.soldOut).reverse().map((g) => [g.store, g])).values()].reverse();
  const fronts = windows.flatMap((g): Front[] => { const stall = stalls.find((s) => s.id === g.store); return stall ? [{ goods: g, stall }] : []; }).slice(0, 5);
  const inStreet = new Set(fronts.map((f) => f.goods.id));
  const lead = goods.find((g) => g.image && !g.soldOut && !inStreet.has(g.id)) ?? goods.find((g) => g.image);
  const everything = lead ? [lead, ...goods.filter((g) => g !== lead)] : goods;
  const kinds = aisles.flatMap((a) => a.kinds.map((k) => ({ ...k, department: a.key })));
  const h2 = "text-[clamp(2.1rem,4.6vw,3.6rem)]";
  return (
    <Market search tab="home">
      <main className="flex-1">
        <div className={`${page} pt-5 md:pt-10`}>
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3 pb-5 md:pb-8">
            <h1 className="max-w-[13ch] text-[clamp(2.7rem,6.2vw,5.6rem)] !leading-[0.94] md:max-w-none">Small shops, all on one street</h1>
            <p className="max-w-[19rem] md:pb-1.5 md:leading-snug">Get your store space on èki for free, with your own URL. <a href="#free" className="link whitespace-nowrap">See how</a></p>
          </div>
        </div>
        {fronts.length > 0 && <div className="mx-auto max-w-[96rem] md:px-6"><Street fronts={fronts} /></div>}

        {kinds.length > 1 && (
          <section aria-labelledby="kinds" className={`${page} pt-16 md:pt-28`}>
            <h2 id="kinds" className="font-sans !text-lg !font-semibold !tracking-normal">Shop by category</h2>
            <ul className="mt-3 flex flex-wrap items-center gap-x-[0.55em] gap-y-1 font-display text-[clamp(1.75rem,4.9vw,4.1rem)] leading-[1.18] tracking-[-0.02em] md:mt-5">
              {kinds.slice(0, 24).map((k) => (
                <li key={k.key} className="max-w-full"><a href={aisleHref(k.department, k.key)} className="kind">{k.image && <Accent image={k.image} />}<span className="min-w-0 break-words">{k.name}</span></a></li>
              ))}
              <li><a href="/categories" className="link font-sans text-lg tracking-normal">All categories</a></li>
            </ul>
          </section>
        )}

        {offers.length > 1 && (
          <section aria-labelledby="offers" className="mt-16 bg-sun py-10 md:mt-28 md:py-16">
            <div className={`${page} lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-10`}>
              <div className="flex items-end justify-between gap-5 lg:flex-col lg:items-start lg:justify-start"><h2 id="offers" className={h2}>Prices cut now</h2><a href="/find?offer=1" className="shrink-0 py-1.5 font-medium underline underline-offset-4 hover:no-underline">See all</a></div>
              <ul className="-mx-3 mt-5 flex snap-x scroll-px-3 gap-3 overflow-x-auto px-3 pb-3 [scrollbar-color:var(--color-ink)_transparent] [scrollbar-width:thin] md:gap-5 lg:mx-0 lg:mt-0 lg:scroll-px-0 lg:px-0">{offers.map((g) => <li key={g.id} className="w-44 shrink-0 snap-start md:w-60"><GoodsCard g={g} onSun /></li>)}</ul>
            </div>
          </section>
        )}

        <section aria-labelledby="everything" className={`${page} pt-16 md:pt-28`}>
          <h2 id="everything" className={h2}>Everything on the market</h2>
          {goods.length ? (
            <>
              <ul className="-mx-3 mb-6 mt-3 flex gap-6 overflow-x-auto border-b border-line px-3 [scrollbar-width:none] md:mx-0 md:mb-8 md:gap-8 md:px-0">
                {[{ key: "", name: "All" }, ...aisles].map((a) => <li key={a.key}><a href={a.key ? aisleHref(a.key) : "/find"} className="flex min-h-12 items-center whitespace-nowrap font-medium hover:text-market-deep hover:underline hover:underline-offset-8">{a.name}</a></li>)}
              </ul>
              <GoodsGrid goods={everything} lead={Boolean(lead)} />
              {total > goods.length && <p className="mt-10 text-center md:mt-14"><a href="/find" className="btn-dark">See all {total} items</a></p>}
            </>
          ) : <p className="mt-3 text-lg">The first shops are setting up. <a className="link" href="/sell">Open yours</a></p>}
        </section>

        <section id="ask-eki" aria-labelledby="ask-title" className="mt-16 scroll-mt-20 bg-ink py-12 text-white md:mt-28 md:py-24">
          <div className={`${page} grid gap-x-16 gap-y-6 lg:grid-cols-2`}>
            <h2 id="ask-title" className="max-w-[12ch] text-[clamp(2.7rem,6.4vw,5.2rem)] !leading-[0.96]">Not sure what to get? Ask èki</h2>
            <div className="min-w-0 lg:self-end"><Assistant ideas={ideasFor(goods)} /></div>
          </div>
        </section>

        {stalls.length > 0 && (
          <section aria-labelledby="stalls" className={`${page} pt-16 md:pt-28`}>
            <div className="mb-6 flex items-baseline justify-between gap-5 md:mb-9"><h2 id="stalls" className={h2}>Shops on the market</h2><a href="/shops" className="link shrink-0 py-1.5">All shops</a></div>
            <Stalls stalls={stalls.slice(0, 6)} />
          </section>
        )}

        <section id="free" aria-labelledby="free-shop-title" className="mt-16 scroll-mt-20 overflow-hidden bg-mint md:mt-28">
          <ClaimAddress around={addressParts()} signUp={appUrl("/sign-up")} frame={page}>
            <h2 id="free-shop-title" className="max-w-xl text-[clamp(2.5rem,5.6vw,4.6rem)] !leading-[0.98]">Get your shop space on èki, free, with your own web address</h2>
          </ClaimAddress>
        </section>
      </main>
    </Market>
  );
}
