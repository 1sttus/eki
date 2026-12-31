import { Logo } from "@/components/ui";
import { marketUrl } from "@/lib/shop-url";

export default function NoShop() {
  return (
    <main className="mx-auto max-w-xl px-5 py-24">
      <div className="mb-8"><Logo href={marketUrl()} /></div>
      <h1 className="text-4xl">Nothing here</h1>
      <p className="mt-3 text-lg text-soft">The shop may be closed, or this product may be gone.</p>
      <a className="btn mt-8" href={marketUrl("/market")}>See other shops on èki</a>
    </main>
  );
}
