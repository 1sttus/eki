import type { Metadata } from "next";
import type { ReactNode } from "react";
import { addressParts, appUrl, marketUrl } from "@/lib/shop-url";
import { listStalls, searchGoods } from "@/modules/marketplace/service";
import { ClaimAddress } from "./free-shop";
import { GoodsGrid, Market, page, Stalls } from "./parts";
import storefront from "./storefront.webp";
import { Awning } from "./street";

export const metadata: Metadata = {
  title: { absolute: "èki, the market for small shops" }, description: "Buy from small shops in one place, or open your own shop free with your own web address.",
  alternates: { canonical: marketUrl() },
};

/** One way to use èki. The whole panel is the link. */
const Door = ({ color, ground, title, href, go, children }: { color: string; ground: string; title: string; href: string; go: string; children: ReactNode }) => (
  <li className="group relative flex flex-col" style={{ background: ground }}>
    <Awning color={color} className="h-14 md:h-16" />
    <h2 className="px-5 pt-8 text-[clamp(2.2rem,3.6vw,3.2rem)] md:px-7 md:pt-12">{title}</h2>
    <p className="px-5 pt-3 md:px-7 md:text-lg md:leading-snug">{children}</p>
    <p className="mt-auto px-5 pb-6 pt-8 md:px-7 md:pb-8"><a href={href} className="inline-flex min-h-11 items-center font-semibold underline decoration-1 underline-offset-4 after:absolute after:inset-0 group-hover:decoration-2">{go}</a></p>
  </li>
);

const questions: [string, ReactNode][] = [
  ["Do I need an account to buy?", "Yes. It is free, and the same account works in every shop. You can look around without one."],
  ["Who am I buying from?", "The shop. Every shop on èki is its own business, with its own prices, delivery and returns. èki gives them the space and keeps the record of your order."],
  ["How do I pay?", "Each shop chooses. You may be able to pay on delivery, when you collect, or by bank transfer. You see the choices before you order."],
  ["Can I deliver for shops on èki?", <>Yes. <a className="link" href="/deliver">Sign up as a delivery person</a>, and once èki approves you, shops and customers can ask you to bring their orders.</>],
  ["What does a shop cost?", "Opening a shop and its web address are free. Showing your goods on the èki market needs a subscription."],
];

export default async function Landing() {
  const [{ goods }, stalls] = await Promise.all([searchGoods({ ready: true, limit: 24 }), listStalls(3, true)]);
  // One thing from each shop first, so the taste of the market is a varied one.
  const pictured = goods.filter((g) => g.image);
  const taste = [...new Set([...new Map([...pictured].reverse().map((g) => [g.store, g])).values()].reverse().concat(pictured))].slice(0, 5);
  const h2 = "text-[clamp(2.1rem,4.6vw,3.6rem)]";
  return (
    <Market landing>
      <main className="flex-1">
        <section className="relative overflow-hidden bg-[#d3d1ce]">
          <div className={`${page} relative z-10 pt-9 text-center md:pt-14`}>
            <h1 className="mx-auto max-w-[15ch] text-[clamp(3rem,8vw,7rem)] !leading-[0.92] md:max-w-none">Your market. Your world.</h1>
            <p className="mx-auto mt-4 max-w-md text-lg leading-snug md:mt-6 md:max-w-2xl md:text-xl">Goods and services from small shops, all in one place. Come in and look around, or open a shop of your own.</p>
            <p className="mt-6 flex flex-wrap justify-center gap-3 md:mt-8"><a href="/market" className="btn-dark">Enter the market</a><a href={`${appUrl("/sign-up")}?next=/new`} className="btn-quiet">Open your shop, free</a></p>
          </div>
          <img src={storefront.src} width={1600} height={1000} alt="A green shop front with the èki.space sign" fetchPriority="high" className="relative -mt-4 block h-[23rem] w-full object-cover object-[48%_50%] [mask-image:linear-gradient(transparent,#000_16%)] md:-mt-8 md:h-[clamp(26rem,64vh,48rem)] md:object-[50%_36%]" />
        </section>

        <section aria-label="What you can do on èki" className={`${page} pt-3 md:pt-6`}>
          <ul className="grid gap-3 sm:grid-cols-2 md:gap-6 xl:grid-cols-4">
            <Door color="#007A43" ground="#E3F6EA" title="Buy" href="/market" go="Enter the market">See what every shop has on sale. Fill one cart from as many shops as you like, and follow each order.</Door>
            <Door color="#E0A400" ground="#FFF4D6" title="Sell" href="/sell" go="Open your shop, free">Get your own online shop with a design, a web address, stock and orders you can run from your phone.</Door>
            <Door color="#06331F" ground="#EEF4F0" title="Offer a service" href={`${appUrl("/sign-up")}?next=/new`} go="Start taking bookings">Barbing, make-up, design, cleaning, photography and more. Customers book you from your own page.</Door>
            <Door color="#C8232B" ground="#FBEDEC" title="Deliver" href="/deliver" go="Sign up as a delivery person">Bring orders from shops to customers. Say where you ride, choose the deliveries you want, and get paid by whoever books you.</Door>
          </ul>
        </section>

        {taste.length > 2 && (
          <section aria-labelledby="taste" className={`${page} pt-16 md:pt-28`}>
            <div className="mb-6 flex items-baseline justify-between gap-5 md:mb-9"><h2 id="taste" className={h2}>On the market now</h2><a href="/market" className="link shrink-0 py-1.5">See everything</a></div>
            <GoodsGrid goods={taste} cols="grid-cols-2 md:grid-cols-5 max-md:[&>li:nth-child(5)]:hidden" />
          </section>
        )}

        <section aria-labelledby="care" className="mt-16 bg-ink py-12 text-white md:mt-28 md:py-24">
          <div className={`${page} grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,6fr)]`}>
            <div>
              <h2 id="care" className="max-w-[11ch] text-[clamp(2.7rem,6.4vw,5.2rem)] !leading-[0.96]">Look first, then pay</h2>
              <p className="mt-6"><a href="/policies" className="inline-flex min-h-11 items-center font-medium text-sun underline underline-offset-4 hover:no-underline">Read the èki policies</a></p>
            </div>
            <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:self-end [&_dd]:mt-2 [&_dd]:text-white/85 [&_dt]:font-display [&_dt]:text-[1.8rem] [&_dt]:leading-tight">
              <div><dt>When you buy</dt><dd>Check the goods before you pay, whenever you meet the shop or its rider. If you pay online first, check them the moment they arrive.</dd></div>
              <div><dt>When you sell</dt><dd>Get paid before you hand goods over, in person or online. See the money in your account. A screenshot is not proof.</dd></div>
              <div><dt>Stay on èki</dt><dd>Pay only the way your order page shows. èki cannot trace or answer for deals made somewhere else.</dd></div>
              <div><dt>Keep the record</dt><dd>Every order has its own page and a receipt. Keep both until you are happy.</dd></div>
            </dl>
          </div>
        </section>

        {stalls.length > 0 && (
          <section aria-labelledby="stalls" className={`${page} pt-16 md:pt-28`}>
            <div className="mb-6 flex items-baseline justify-between gap-5 md:mb-9"><h2 id="stalls" className={h2}>Meet some of the shops</h2><a href="/shops" className="link shrink-0 py-1.5">All shops</a></div>
            <Stalls stalls={stalls} />
          </section>
        )}

        <section aria-labelledby="questions" className={`${page} grid gap-x-16 gap-y-6 pt-16 md:pt-28 lg:grid-cols-[minmax(0,4fr)_minmax(0,6fr)]`}>
          <h2 id="questions" className={h2}>Good to know</h2>
          <div className="border-t border-line">
            {questions.map(([q, a]) => <details key={q} className="group border-b border-line"><summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-5 py-3 text-lg font-semibold hover:text-market-deep [&::-webkit-details-marker]:hidden">{q}<svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6 shrink-0 transition-transform group-open:rotate-45 motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg></summary><p className="max-w-prose pb-5 text-lg text-soft">{a}</p></details>)}
          </div>
        </section>

        <section id="free" aria-labelledby="free-shop-title" className="mt-16 scroll-mt-20 overflow-hidden bg-mint md:mt-28">
          <ClaimAddress around={addressParts()} signUp={appUrl("/sign-up")} frame={page}>
            <h2 id="free-shop-title" className="max-w-xl text-[clamp(2.5rem,5.6vw,4.6rem)] !leading-[0.98]">Get your shop space on èki, free, with your own web address</h2>
          </ClaimAddress>
        </section>
      </main>
    </Market>
  );
}
