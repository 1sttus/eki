/** The end of every shop's front page, whatever its design: a closer look at some goods in the seller's own words, and how buying works. */
import { marketUrl } from "@/lib/shop-url";
import { Icon, Picture, Price, productPath, sectionsOf, wide, type Props } from "./parts";

export function Closer({ orders, chat, ...props }: Props & { orders: boolean; chat: boolean }) {
  const { shop, base } = props;
  if (!shop.products.length) return null;
  const told = shop.products.filter((p) => p.imageId && p.stock !== 0 && p.description.trim().length > 40);
  // Market has a feature of its own when it is full, and Gallery opens with one.
  const few = shop.products.length <= 8;
  const looks = shop.layout === "gallery" || (shop.layout === "market" && !few) ? [] : told.slice(few ? 0 : -2, few ? (shop.products.length < 5 ? 4 : 2) : undefined);
  const services = shop.products.every((p) => p.serviceAt), some = shop.products.some((p) => p.serviceAt);
  const steps = [
    services ? ["Choose a service", "Open it to see what is included, how long it takes and what it costs."] : ["Choose what you want", sectionsOf(shop.products).length > 1 ? "Browse by section or search. Each page has the pictures, the choices and the price." : "Each page has the pictures, the choices and the price."],
    orders ? ["Order here", `Add it to your cart and check out with your free èki account.${chat ? " You can also order on WhatsApp." : ""}`] : ["Send your order", chat ? "Send it on WhatsApp from the product page or your cart, and agree delivery and payment with the shop." : "Contact the shop from the details below, and agree delivery and payment."],
    services ? ["Check, then pay the balance", "Look at the finished work before you pay what is left."] : ["Check, then pay", `Inspect the goods before you pay when you collect them or pay on delivery. If you paid first, check them as soon as they arrive.${some ? " For a service, look at the finished work." : ""}`],
  ] as const;
  return (
    <>
      {looks.length > 0 && (
        <section aria-labelledby="closer" className={`${wide} pt-16 md:pt-24`}>
          <h2 id="closer" className="mb-6 text-[clamp(1.8rem,4.5vw,2.9rem)] md:mb-10">A closer look</h2>
          <ul className="grid gap-10 md:gap-16">
            {looks.map((p, i) => (
              <li key={p.id} className="group relative grid items-center gap-5 md:grid-cols-2 md:gap-14">
                <span className={`block overflow-hidden rounded-(--card-r) bg-(--tile) ${i % 2 ? "md:order-2" : ""}`}><Picture {...props} p={p} className="aspect-[5/4] w-full transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none" /></span>
                <div className="min-w-0"><h3 className="break-words text-[clamp(1.6rem,3.4vw,2.4rem)]"><a href={base + productPath(p)} className="after:absolute after:inset-0">{p.name}</a></h3><p className="mt-3 line-clamp-5 max-w-md whitespace-pre-line text-lg leading-snug text-(--muted)">{p.description}</p><Price shop={shop} p={p} className="mt-4 text-xl font-semibold" /><span className="mt-3 inline-block font-medium underline underline-offset-4 group-hover:decoration-2">See it</span></div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="buying" className={`${wide} pt-16 md:pt-24`}>
        <div className="rounded-(--card-r) bg-(--tile) px-5 py-8 md:px-10 md:py-12">
          <h2 id="buying" className="text-[clamp(1.6rem,3.8vw,2.4rem)]">How to buy from {shop.name}</h2>
          <ol className="mt-6 grid gap-6 md:mt-8 md:grid-cols-3 md:gap-10">{steps.map(([title, text], i) => <li key={title}><Icon name={(["search", "bag", "truck"] as const)[i]!} /><h3 className="mt-3 text-xl">{title}</h3><p className="mt-1.5 text-(--muted)">{text}</p></li>)}</ol>
          <p className="mt-6"><a href={marketUrl("/policies#customers")} className="inline-block py-1 font-medium underline underline-offset-4">How èki keeps buying fair</a></p>
        </div>
      </section>
    </>
  );
}
