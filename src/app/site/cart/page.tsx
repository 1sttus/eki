import { cookies } from "next/headers";
import { BAGS, parseBags } from "@/lib/bags";
import { readBagged } from "@/modules/marketplace/bags";
import { searchGoods } from "@/modules/marketplace/service";
import { GoodsGrid, Market, page } from "../parts";
import { CartsView } from "./carts";

export const metadata = { title: "Your cart", robots: { index: false } };
/** Everything a visitor has picked, from every shop. */
export default async function Page() {
  const text = (await cookies()).get(BAGS)?.value ?? "";
  const [shops, { goods }] = await Promise.all([readBagged(parseBags(text)), searchGoods({ sort: "new", ready: true, limit: 12 })]);
  const empty = (
    <>
      <div className="mt-3 bg-white p-6 md:mt-6 md:p-10"><p className="font-display text-2xl font-bold">Nothing in it yet</p><p className="mt-1.5 text-lg">Tap the plus on anything you like and it waits for you here.</p><a href="/find" className="btn mt-6">See everything on sale</a></div>
      {goods.length > 0 && <section aria-labelledby="new" className="pt-10"><h2 id="new" className="mb-4 text-2xl md:text-[1.9rem]">New on the market</h2><GoodsGrid goods={goods} /></section>}
    </>
  );
  return <Market search tab="cart" title="Your cart"><main className="flex-1 bg-sheet pb-8 md:pb-14 md:pt-10"><div className={page}><h1 className="text-4xl max-md:sr-only">Your cart</h1><CartsView shops={shops} initial={text} empty={empty} /></div></main></Market>;
}
