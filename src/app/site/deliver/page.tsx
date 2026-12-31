import { appUrl, marketUrl } from "@/lib/shop-url";
import { Awning } from "../street";
import { Market, page } from "../parts";

export const metadata = { title: "Deliver with èki", description: "Sign up as a delivery person on èki. Bring orders from shops to customers and get paid by whoever books you.", alternates: { canonical: marketUrl("/deliver") } };

export default function Page() {
  const signUp = `${appUrl("/sign-up")}?next=/deliver`;
  const h2 = "text-[clamp(2.1rem,4.6vw,3.6rem)]";
  return (
    <Market>
      <main className="flex-1">
        <section className="bg-[#FBEDEC]">
          <Awning color="#C8232B" className="h-14 md:h-20" />
          <div className={`${page} pb-14 pt-12 md:pb-24 md:pt-20`}>
            <h1 className="max-w-[14ch] text-[clamp(3rem,8vw,6.5rem)] !leading-[0.95]">Deliver for the shops near you</h1>
            <p className="mt-5 max-w-xl text-lg leading-snug md:text-xl">Shops on èki need people to bring orders to their customers. Use a motorcycle, a car, a van, a bicycle or your feet. You choose the deliveries you take.</p>
            <p className="mt-8 flex flex-wrap gap-3"><a href={signUp} className="btn-dark">Sign up as a delivery person</a><a href={appUrl("/deliver")} className="btn-quiet">I already deliver</a></p>
          </div>
        </section>
        <section className={`${page} py-16 md:py-24`}>
          <h2 className={h2}>How it works</h2>
          <ol className="mt-9 grid gap-x-10 gap-y-9 md:grid-cols-3">
            {[
              ["Tell us who you are", "Your name, phone number, vehicle and the areas you know. èki looks at every request before you can be chosen."],
              ["Say yes or no", "You see the shop, the area, the goods and what it pays before you answer. The customer's address and number open once you accept."],
              ["Collect and deliver", "Mark each step on your phone. Whoever booked you, the shop or the customer, pays you directly."],
            ].map(([title, text], i) => (
              <li key={title} className="flex gap-5 md:block">
                <span aria-hidden className="font-display text-6xl leading-none text-market md:text-8xl">{i + 1}</span>
                <div><h3 className="text-2xl md:mt-5">{title}</h3><p className="mt-2 max-w-sm text-soft">{text}</p></div>
              </li>
            ))}
          </ol>
        </section>
        <section className="bg-sheet">
          <div className={`${page} py-16 md:py-24`}>
            <h2 className={h2}>What we ask of you</h2>
            <ul className="mt-8 max-w-3xl divide-y divide-line border-y border-line text-lg">
              <li className="py-4">Hand goods over only when they are paid for. If an order is not paid, èki tells you, and you cannot mark it as delivered.</li>
              <li className="py-4">Let the customer look at the goods before they pay on delivery.</li>
              <li className="py-4">Keep each customer&apos;s name, number and address to yourself.</li>
            </ul>
            <p className="mt-6 max-w-3xl text-soft">You work for yourself, not for èki. èki does not promise a number of deliveries and does not hold your money. Read the <a className="link" href="/policies#delivery">delivery policy</a>.</p>
            <p className="mt-8"><a href={signUp} className="btn">Sign up as a delivery person</a></p>
          </div>
        </section>
      </main>
    </Market>
  );
}
