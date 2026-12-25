import type { Metadata } from "next";
import { marketUrl } from "@/lib/shop-url";
import { listStalls } from "@/modules/marketplace/service";
import { Market, page, Stalls } from "../parts";

export const metadata: Metadata = { title: "Shops", description: "Every shop open on EKI.", alternates: { canonical: marketUrl("/shops") } };
export default async function Shops() {
  const stalls = await listStalls(120);
  return (
    <Market search>
      <main className={`${page} pt-6 md:pt-10`}>
        <h1 className="mb-8 text-[clamp(2rem,6vw,3.25rem)] md:mb-11">Shops on EKI</h1>
        {stalls.length ? <Stalls stalls={stalls} /> : <p className="text-lg">The first shops are setting up. <a className="link" href="/sell">Open yours</a></p>}
      </main>
    </Market>
  );
}
