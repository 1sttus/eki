import type { Metadata } from "next";
import { Tile } from "@/components/ui";
import { marketUrl } from "@/lib/shop-url";
import { listAisles } from "@/modules/marketplace/service";
import { aisleHref, Market, page } from "../parts";
import { Rail } from "./rail";

export const metadata: Metadata = { title: "Categories", description: "Everything on the èki market, by category.", alternates: { canonical: marketUrl("/categories") } };
export default async function Categories({ searchParams }: { searchParams: Promise<{ in?: string | string[] }> }) {
  const [aisles, query] = await Promise.all([listAisles(), searchParams]);
  const first = (aisles.find((a) => a.key === query.in) ?? aisles[0])?.key;
  return (
    <Market search tab="categories">
      <main className="flex flex-1 flex-col md:pb-20 md:pt-8">
        <div className={`${page} flex flex-1 flex-col max-md:!px-0`}>
          <h1 className="text-[clamp(2.4rem,6vw,4.6rem)] max-md:sr-only md:mb-8">Categories</h1>
          {first ? (
            <Rail names={aisles.map(({ key, name }) => ({ key, name }))} first={first}>
              {aisles.map((a) => (
                <div key={a.key}>
                  <a href={aisleHref(a.key)} className="flex min-h-11 items-center justify-between gap-3 font-display text-[1.6rem] font-medium leading-tight md:text-[2.2rem]"><span>{a.name}</span><span className="shrink-0 font-sans text-[15px] font-medium text-market-deep underline underline-offset-4">See all {a.count}</span></a>
                  <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-5 min-[420px]:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                    {a.kinds.map((k) => (
                      <li key={k.key}><a href={aisleHref(a.key, k.key)} className="group block text-center">
                        <span className="block aspect-square overflow-hidden bg-sheet">{k.image ? <img src={k.image} alt="" loading="lazy" className="h-full w-full object-cover mix-blend-multiply" /> : <Tile name={k.name} className="h-full w-full opacity-20" />}</span>
                        <span className="mt-2 block text-[15px] font-medium leading-tight group-hover:underline">{k.name}</span>
                      </a></li>
                    ))}
                  </ul>
                </div>
              ))}
            </Rail>
          ) : <p className="p-4 text-lg">Nothing is on sale yet. <a className="link" href="/sell">Open the first shop</a></p>}
        </div>
      </main>
    </Market>
  );
}
