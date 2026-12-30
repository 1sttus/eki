import { Symbol } from "@/components/ui";
import { addressParts, appUrl, marketUrl } from "@/lib/shop-url";
import { asPublic } from "@/db/client";
import { listDesigns } from "@/modules/storefront/designs";
import { previews } from "@/modules/storefront/previews";
import { Market } from "../parts";
import { NameYourShop } from "./name-your-shop";

export const metadata = { title: "Open a free shop on èki", description: "Get your own online shop on èki, free, with your own address and a design made for your trade. For goods and for services.", alternates: { canonical: marketUrl("/sell") } };

const grounds = ["#e3f6ea", "#fff4d6", "#eef4f0", "#f4f7f5"];

export default async function Landing() {
  // Pictures show the layouts as they come, so a design with its own letters or colours is left for the vault.
  const designs = (await asPublic((tx) => listDesigns(tx))).filter((d) => !Object.keys(d.style).length);
  const front = designs.slice(0, 10), rest = designs.length - front.length;
  const signUp = appUrl("/sign-up");
  return (
    <Market>
      <main>
        <NameYourShop around={addressParts()} signUp={signUp} />

        <section id="designs" className="mx-auto max-w-7xl scroll-mt-4 px-2.5 pt-20 md:px-4 md:pt-28">
          <div className="px-2.5 md:flex md:items-end md:justify-between md:gap-12 md:px-4">
            <h2 className="max-w-2xl text-[clamp(2.1rem,6.5vw,3.75rem)] leading-[1.02]">A design made for what you sell</h2>
            <p className="mt-4 max-w-sm text-lg text-soft md:mt-0">Every shop opens in the Market design, in your own colour. Swap to another design from the vault any day. Your products stay where they are.</p>
          </div>
          <ul className="mt-9 grid grid-cols-2 gap-2.5 md:mt-12 md:gap-4 lg:grid-cols-5">
            {front.map((look, i) => (
              <li key={look.key} className="flex flex-col overflow-hidden px-3.5 pt-5 md:px-5 md:pt-7" style={{ background: grounds[i % 4] }}>
                <h3 className="text-2xl md:text-3xl">{look.name}</h3>
                <p className="mb-5 mt-1.5 max-md:text-[15px] max-md:leading-snug">{look.about}</p>
                <div className="mt-auto aspect-[10/13] w-full overflow-hidden border-x-[5px] border-t-[5px] border-ink bg-ink">
                  <img src={previews[look.layout].src} width={previews[look.layout].width} height={previews[look.layout].height} alt={`A sample shop in the ${look.name} design`} loading="lazy" className="block h-auto w-full" />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 px-2.5 text-soft md:px-4">These are sample shops with sample goods.{rest > 0 && ` ${rest} more ${rest === 1 ? "is" : "are"} in the design vault, and èki keeps adding to it.`}</p>
        </section>

        <section id="how" className="mx-auto max-w-7xl scroll-mt-4 px-5 py-20 md:px-8 md:py-28">
          <h2 className="max-w-2xl text-[clamp(2.1rem,6.5vw,3.75rem)] leading-[1.02]">From your name to an open shop</h2>
          <ol className="mt-10 grid gap-x-10 gap-y-10 md:mt-14 md:grid-cols-3">
            {[
              ["Say what you do", "Sell goods or offer a service. Use your own words, add your phone number and claim an address customers can remember."],
              ["Make it look like yours", "Choose a design. Upload your logo and èki picks out your colour from it."],
              ["Add what you offer and open", "A photo, a name and a price is enough. Skip it and come back if you are busy."],
            ].map(([title, text], i) => (
              <li key={title} className="flex gap-5 md:block">
                <span aria-hidden className="font-display text-6xl font-semibold leading-none tracking-[-0.05em] text-market md:text-8xl">{i + 1}</span>
                <div>
                  <h3 className="text-2xl md:mt-5">{title}</h3>
                  <p className="mt-2 max-w-sm text-soft">{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <h3 className="mt-14 text-2xl md:mt-20">Want your products on the èki market too?</h3>
          <p className="mt-2 max-w-2xl text-lg text-soft">Your shop and its address are free. To show your products on èki's front page and in its search, ask for a place from your dashboard. It needs a subscription, and èki looks at every shop before letting it on.</p>
        </section>

        <section id="services" className="scroll-mt-4 bg-sheet">
          <div className="mx-auto max-w-7xl px-5 py-20 md:px-8 md:py-28">
            <h2 className="max-w-2xl text-[clamp(2.1rem,6.5vw,3.75rem)] leading-[1.02]">Offer a service? Open a shop for it</h2>
            <dl className="mt-10 divide-y divide-line border-y border-line md:mt-14">
              {[
                ["Tutors, advisers and other calls", "Customers book a time and meet you on a call, from any country. You send the link on their order page."],
                ["Barbers, make-up, hair and nails", "Customers book a free time or join today's line from their phone. Everyone sees how many are ahead, how long the wait is and when to leave home. You can offer home visits and set what you charge to travel."],
                ["Designers and video editors", "Offer up to three packages, each with a price, a delivery date and a number of changes. Take the details, deliver the files and handle changes in one place. The full files open once you confirm you have been paid."],
                ["Photographers", "Customers pick a time for the session, choose their favourites from the pictures you send, then get the finished ones on their order page."],
                ["Cleaning, repairs, events and more", "Customers ask for a day and you agree it with them."],
              ].map(([title, text]) => <div key={title} className="grid gap-x-12 gap-y-2 py-6 md:grid-cols-[1fr_1.4fr] md:py-8"><dt className="font-display text-2xl font-semibold tracking-[-0.03em]">{title}</dt><dd className="max-w-2xl md:text-lg">{text}</dd></div>)}
            </dl>
          </div>
        </section>

        <section className="relative overflow-hidden bg-ink text-white">
          <Symbol className="mx-auto h-56 md:absolute md:right-[12%] md:top-1/2 md:h-[72%] md:-translate-y-1/2" />
          <div className="px-6 pb-10 md:relative md:max-w-[52%] md:px-14 md:py-28">
            <h2 className="text-[clamp(2.1rem,6.5vw,3.75rem)] leading-[1.02]">Your shop stays yours</h2>
            <p className="mt-5 max-w-md text-lg">
              Each shop on èki has its own address, its own look and its own records, kept apart from every other seller. You can close your shop or change its address whenever you like.
            </p>
            <a href={`${signUp}?next=/new`} className="mt-8 inline-flex min-h-12 items-center bg-white px-7 font-medium text-ink hover:bg-sun">Start your shop</a>
          </div>
        </section>
      </main>
    </Market>
  );
}
