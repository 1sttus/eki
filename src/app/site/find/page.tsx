import type { Metadata } from "next";
import { openCategories, searchGoods } from "@/modules/marketplace/service";
import { GoodsGrid, Market, page } from "../parts";

export const metadata: Metadata = { title: "Find", robots: { index: false } };
const one = (value: string | string[] | undefined, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export default async function Find({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const q = one(query.q, 300);
  const categories = await openCategories();
  const category = categories.find((c) => c.key === query.category);
  const { goods, close } = await searchGoods({ q, category: category?.key, limit: 60 });
  const link = (key?: string) => `/find?${new URLSearchParams({ ...(q ? { q } : {}), ...(key ? { category: key } : {}) })}`;
  return (
    <Market search q={q}>
      <main className={`${page} pt-6 md:pt-10`}>
        <h1 className="break-words text-[clamp(2rem,6vw,3.25rem)]">{q ? `Results for ${q}` : (category?.name ?? "Everything on EKI")}</h1>
        {close && goods.length > 0 && <p className="mt-3 text-lg">Nothing matches all of that. These come close.</p>}
        <nav aria-label="Kinds of shop" className="mb-9 mt-6">
          <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
            {[{ key: "", name: "All" }, ...categories].map((c) => <li key={c.key}><a href={link(c.key)} aria-current={(category?.key ?? "") === c.key ? "page" : undefined} className="flex min-h-11 items-center whitespace-nowrap rounded-full bg-sheet px-4 font-medium hover:bg-line aria-[current=page]:bg-ink aria-[current=page]:text-white">{c.name}</a></li>)}
          </ul>
        </nav>
        {goods.length ? <GoodsGrid goods={goods} /> : (
          <div className="max-w-lg">
            <p className="text-lg">{q ? "No shop has that yet. Try fewer words, or ask for it in your own words and EKI will suggest what comes close." : "Nothing is on sale here yet."}</p>
            <p className="mt-6 flex flex-wrap gap-3"><a href="/" className="btn">Ask EKI</a><a href="/shops" className="btn-quiet">See the shops</a></p>
          </div>
        )}
      </main>
    </Market>
  );
}
