import type { Metadata } from "next";
import { marketUrl } from "@/lib/shop-url";
import { listStalls } from "@/modules/marketplace/service";
import { Market, page, Stalls } from "../parts";

export const metadata: Metadata = { title: "Shops", description: "Every shop on the èki market.", alternates: { canonical: marketUrl("/shops") } };
export default async function Shops() {
  const stalls = await listStalls(120);
  return (
    <Market search tab="shops">
      <main className="flex-1 bg-sheet pb-8 md:pb-14"><div className={`${page} pt-4 md:pt-8`}>
        <h1 className="mb-5 text-[clamp(1.75rem,4vw,2.6rem)]">Shops on èki</h1>
        {stalls.length ? <Stalls stalls={stalls} /> : <p className="text-lg">The first shops are setting up. <a className="link" href="/sell">Open yours</a></p>}
      </div></main>
    </Market>
  );
}
