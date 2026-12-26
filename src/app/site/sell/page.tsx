import { Symbol } from "@/components/ui";
import { addressParts, appUrl, marketUrl } from "@/lib/shop-url";
import { templates } from "@/modules/storefront/catalogue";
import { previews } from "@/modules/storefront/previews";
import { Market } from "../parts";
import { NameYourShop } from "./name-your-shop";

export const metadata = { title: "Open a free shop on EKI", description: "Get your own online shop on EKI, free, with your own address and a design made for your trade.", alternates: { canonical: marketUrl("/sell") } };

const grounds = ["#f8f1e6", "#eff1f5", "#f0f6ef", "#f1e3d3"];

export default function Landing() {
  const signUp = appUrl("/sign-up");
  return (
    <Market>
      <main>
        <NameYourShop around={addressParts()} signUp={signUp} />

        <section id="designs" className="mx-auto max-w-7xl scroll-mt-4 px-2.5 pt-20 md:px-4 md:pt-28">
          <div className="px-2.5 md:flex md:items-end md:justify-between md:gap-12 md:px-4">
            <h2 className="max-w-2xl text-[clamp(2.1rem,6.5vw,3.75rem)] leading-[1.02]">A design made for what you sell</h2>
            <p className="mt-4 max-w-sm text-lg text-soft md:mt-0">Pick a design now and swap it any day. Your products stay where they are.</p>
          </div>
          <ul className="mt-9 grid grid-cols-2 gap-2.5 md:mt-12 md:gap-4 lg:grid-cols-5">
            {templates.filter((t) => t.trade).map((look, i) => (
              <li key={look.key} className="flex flex-col overflow-hidden px-3.5 pt-5 md:px-5 md:pt-7" style={{ background: grounds[i % 4] }}>
                <h3 className="text-2xl md:text-3xl">{look.name}</h3>
                <p className="mb-5 mt-1.5 max-md:text-[15px] max-md:leading-snug">{look.text}</p>
                <div className="mt-auto aspect-[10/13] w-full overflow-hidden border-x-[5px] border-t-[5px] border-ink bg-ink">
                  <img src={previews[look.key].src} width={previews[look.key].width} height={previews[look.key].height} alt={`A sample shop in the ${look.name} design`} loading="lazy" className="block h-auto w-full" />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 px-2.5 text-soft md:px-4">These are sample shops with sample goods. Five more designs, {templates.filter((t) => !t.trade).map((t) => t.name).join(", ").replace(/, (?!.*, )/, " and ")}, suit any trade.</p>
        </section>

        <section id="how" className="mx-auto max-w-7xl scroll-mt-4 px-5 py-20 md:px-8 md:py-28">
          <h2 className="max-w-2xl text-[clamp(2.1rem,6.5vw,3.75rem)] leading-[1.02]">From your name to an open shop</h2>
          <ol className="mt-10 grid gap-x-10 gap-y-10 md:mt-14 md:grid-cols-3">
            {[
              ["Say what you sell", "Pick a category, add your phone number and claim an address customers can remember."],
              ["Make it look like yours", "Choose a design. Upload your logo and EKI picks out your colour from it."],
              ["Add products and open", "A photo, a name and a price is enough. Skip it and come back if you are busy."],
            ].map(([title, text], i) => (
              <li key={title} className="flex gap-5 md:block">
                <span aria-hidden className="font-display text-6xl font-semibold leading-none tracking-[-0.05em] text-bronze md:text-8xl">{i + 1}</span>
                <div>
                  <h3 className="text-2xl md:mt-5">{title}</h3>
                  <p className="mt-2 max-w-sm text-soft">{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <h3 className="mt-14 text-2xl md:mt-20">Want your products on the EKI market too?</h3>
          <p className="mt-2 max-w-2xl text-lg text-soft">Your shop and its address are free. To show your products on EKI's front page and in its search, ask for a place from your dashboard. It needs a subscription, and EKI looks at every shop before letting it on.</p>
        </section>

        <section className="relative overflow-hidden bg-ink text-white">
          <Symbol className="ml-auto w-3/4 md:absolute md:right-0 md:top-1/2 md:w-[min(46%,38rem)] md:-translate-y-1/2" />
          <div className="px-6 pb-10 md:relative md:max-w-[52%] md:px-14 md:py-28">
            <h2 className="text-[clamp(2.1rem,6.5vw,3.75rem)] leading-[1.02]">Your shop stays yours</h2>
            <p className="mt-5 max-w-md text-lg">
              Each shop on EKI has its own address, its own look and its own records, kept apart from every other seller. You can close your shop or change its address whenever you like.
            </p>
            <a href={`${signUp}?next=/new`} className="mt-8 inline-flex min-h-12 items-center bg-white px-7 font-medium text-ink hover:bg-gold">Start your shop</a>
          </div>
        </section>
      </main>
    </Market>
  );
}
