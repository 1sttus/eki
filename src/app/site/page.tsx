import type { Metadata } from "next";
import { Tile } from "@/components/ui";
import { addressParts, appUrl, marketUrl } from "@/lib/shop-url";
import { listAisles, listStalls, searchGoods, type Goods } from "@/modules/marketplace/service";
import { Assistant } from "./assistant";
import { ClaimAddress } from "./free-shop";
import { Showcase, type Shown } from "./showcase";
import storefront from "./storefront.webp";
import { aisleHref, Demo, GoodsCard, GoodsGrid, Market, Next, page, Stalls } from "./parts";

export const metadata: Metadata = {
  title: { absolute: "èki, the market for small shops" }, description: "Buy from small shops in one place. See everything on sale, look by category, or ask for what you want.",
  alternates: { canonical: marketUrl() },
};

/** What the assistant is offered to start with, picked from what is really on sale. */
const ideasFor = (goods: Goods[]) => [...goods.slice(1, 3).map((g) => `Something like ${g.name.toLowerCase()}`), "Help me choose a gift"];
const large = (image: string) => image.replace("w=480", "w=960");
const SHOWN = 36;

export default async function Home() {
  const [{ goods, total }, { goods: offers }, aisles, stalls] = await Promise.all([searchGoods({ limit: SHOWN }), searchGoods({ offer: true, ready: true, limit: 12 }), listAisles(), listStalls(6, true)]);
  // One from each of several shops, for the big picture and the two beside it.
  const lead = [...new Map(goods.filter((g) => g.image && !g.soldOut).reverse().map((g) => [g.shop, g])).values()].reverse();
  const beside = lead.length > 3 ? lead.slice(-2) : [];
  const shown = (beside.length ? lead.slice(0, -2) : lead).slice(0, 5).map(({ id, name, price, shop, href, image, demo }): Shown => ({ id, name, price, shop, href, image: large(image!), demo }));
  const kinds = aisles.flatMap((a) => a.kinds.map((k) => ({ ...k, department: a.key }))).sort((a, b) => Number(Boolean(b.image)) - Number(Boolean(a.image)));
  // With few departments, the side list opens them up so that it still fills the space.
  const side = aisles.length > 5 ? aisles.slice(0, 11).map((a) => ({ name: a.name, href: aisleHref(a.key), inner: false }))
    : aisles.flatMap((a) => [{ name: a.name, href: aisleHref(a.key), inner: false }, ...a.kinds.map((k) => ({ name: k.name, href: aisleHref(a.key, k.key), inner: true }))]).slice(0, 9);
  const h2 = "text-2xl md:text-[1.9rem]";
  const top = shown.length ? `grid gap-3 lg:grid-cols-[15rem_minmax(0,1fr)] ${beside.length ? "xl:grid-cols-[16rem_minmax(0,1fr)_17rem]" : ""}` : "";
  return (
    <>
      <a href="#free" className="block bg-ink px-4 py-2 text-center text-white max-md:text-[15px] md:py-2.5 hover:bg-market-deep"><span className="font-medium max-md:hidden">Get your store space on èki for free, with your own URL.</span><span className="font-medium md:hidden">Get your free shop on èki.</span> <span className="whitespace-nowrap underline underline-offset-4">See how</span></a>
      <Market search tab="home">
        <main className="flex-1 bg-sheet pb-8 md:pb-14 md:pt-4">
          <h1 className="sr-only">èki, the market for small shops</h1>
          {shown.length > 0 && (
            <div className={`${page} ${top}`}>
              <nav aria-label="Browse by category" className="bg-white py-2 max-lg:hidden">
                <ul>{side.map((s) => <li key={s.href}><a href={s.href} className={`flex min-h-11 items-center justify-between gap-2 px-4 leading-tight hover:bg-sheet hover:text-market-deep ${s.inner ? "pl-7" : "font-medium"}`}>{s.name}<Next /></a></li>)}</ul>
              </nav>
              <div className="grid min-w-0 max-md:-mx-3"><Showcase goods={shown} /></div>
              {beside.length > 0 && <div className="grid grid-cols-2 gap-3 lg:col-span-2 xl:col-span-1 xl:grid-cols-1">{beside.map((g) => (
                <a key={g.id} href={g.href} className="group relative flex items-center gap-3 bg-white p-3 hover:outline-2 hover:outline-market-deep max-sm:flex-col max-sm:items-stretch xl:flex-col xl:items-stretch">
                  {g.demo && <Demo className="absolute left-3 top-3" />}
                  <img src={g.image!} alt="" className="aspect-square w-full object-cover sm:w-32 xl:aspect-[5/3] xl:w-full" />
                  <span className="min-w-0"><span className="line-clamp-1 font-medium group-hover:underline">{g.name}</span><span className="block font-semibold tabular-nums">{g.price}</span></span>
                </a>
              ))}</div>}
            </div>
          )}

          {kinds.length > 1 && (
            <section aria-labelledby="kinds" className={`${page} pt-3`}>
              <div className="bg-white py-5">
                <h2 id="kinds" className={`${h2} px-4 md:px-6`}>Shop by category</h2>
                <ul className="mt-4 flex snap-x gap-1 overflow-x-auto px-3 [scrollbar-width:thin] md:px-5">
                  {kinds.map((k) => (
                    <li key={k.key} className="w-28 shrink-0 snap-start md:w-auto md:min-w-36 md:max-w-48 md:flex-1">
                      <a href={aisleHref(k.department, k.key)} className="group block p-1.5 text-center">
                        <span className="mx-auto block aspect-square overflow-hidden rounded-full bg-sheet">{k.image ? <img src={k.image} alt="" loading="lazy" className="h-full w-full object-cover mix-blend-multiply transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none" /> : <Tile name={k.name} className="h-full w-full" />}</span>
                        <span className="mt-2 block text-[15px] font-medium leading-tight group-hover:underline md:text-base">{k.name}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {offers.length > 1 && (
            <section aria-labelledby="offers" className={`${page} pt-3`}>
              <div className="bg-sun p-3 md:p-5">
                <div className="flex items-baseline justify-between gap-4 px-1"><h2 id="offers" className={h2}>Prices cut now</h2><a href="/find?offer=1" className="py-1.5 font-medium underline underline-offset-4 hover:no-underline">See all</a></div>
                <ul className="-mx-3 mt-3 flex snap-x gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:thin] md:mx-0 md:gap-3 md:px-0">{offers.map((g) => <li key={g.id} className="w-40 shrink-0 snap-start md:w-52"><GoodsCard g={g} /></li>)}</ul>
              </div>
            </section>
          )}

          <section id="ask-eki" aria-labelledby="ask-title" className={`${page} scroll-mt-32 pt-3`}>
            <div className="grid gap-x-12 gap-y-5 bg-ink p-5 text-white md:p-8 lg:grid-cols-[20rem_minmax(0,1fr)]">
              <h2 id="ask-title" className="text-[clamp(1.75rem,3.4vw,2.6rem)]">Not sure what to get? Ask èki</h2>
              <div className="min-w-0"><Assistant ideas={ideasFor(goods)} /></div>
            </div>
          </section>

          <section aria-labelledby="everything" className={`${page} pt-10`}>
            <h2 id="everything" className={h2}>Everything on the market</h2>
            {goods.length ? (
              <>
                <ul className="-mx-3 mb-4 mt-3 flex gap-2 overflow-x-auto px-3 [scrollbar-width:none] md:mx-0 md:px-0">
                  {[{ key: "", name: "All" }, ...aisles].map((a) => <li key={a.key}><a href={a.key ? aisleHref(a.key) : "/find"} className="flex min-h-11 items-center whitespace-nowrap bg-white px-4 font-medium hover:bg-ink hover:text-white">{a.name}</a></li>)}
                </ul>
                <GoodsGrid goods={goods} />
                {total > goods.length && <p className="mt-7 text-center"><a href="/find" className="btn">See all {total} items</a></p>}
              </>
            ) : <p className="mt-3 text-lg">The first shops are setting up. <a className="link" href="/sell">Open yours</a></p>}
          </section>

          {stalls.length > 0 && (
            <section aria-labelledby="stalls" className={`${page} pt-12`}>
              <div className="mb-4 flex items-baseline justify-between gap-5"><h2 id="stalls" className={h2}>Shops on the market</h2><a href="/shops" className="link shrink-0 py-1.5">All shops</a></div>
              <Stalls stalls={stalls} />
            </section>
          )}

          <section id="free" aria-labelledby="free-shop-title" className={`${page} scroll-mt-32 pt-12`}>
            <div className="grid bg-ink text-white lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
              <div className="p-6 md:p-12">
                <h2 id="free-shop-title" className="max-w-xl text-[clamp(2.1rem,5vw,3.4rem)] leading-[1.05]">Get your shop space on èki, free, with your own web address</h2>
                <div className="mt-7"><ClaimAddress around={addressParts()} signUp={appUrl("/sign-up")} /></div>
                <ul className="mt-9 grid gap-x-8 gap-y-5 sm:grid-cols-3">
                  {[["A design for your trade", "Fashion, food, cakes, gadgets and more."], ["Orders in one place", "Stock, payments and receipts on your phone."], ["A place on this market", "Ask for one once your shop is open. It needs a subscription."]].map(([title, text]) => <li key={title}><h3 className="text-xl">{title}</h3><p className="mt-1 leading-snug">{text}</p></li>)}
                </ul>
              </div>
              <img src={storefront.src} alt="" loading="lazy" className="h-full max-h-[40rem] w-full object-cover max-lg:hidden" />
            </div>
          </section>
        </main>
      </Market>
    </>
  );
}
