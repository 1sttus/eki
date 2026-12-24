import { Logo, Symbol } from "@/components/ui";
import { env } from "@/lib/env";
import { urlFor } from "@/lib/hosts";
import { previews } from "@/modules/storefront/previews";
import { NameYourShop } from "./name-your-shop";

const looks = [
  { ...previews.glow, name: "Glow", text: "One full photo, with your products floating over it.", ground: "#cfe4ff" },
  { ...previews.lounge, name: "Lounge", text: "Your colour everywhere, and big cards to swipe.", ground: "#ffd3c2" },
  { ...previews.gallery, name: "Gallery", text: "Dark and quiet, one piece at a time.", ground: "#d8cdbf" },
];

export default function Landing() {
  const base = env.baseDomain;
  const app = urlFor(base, "app", "");
  return (
    <>
      <header className="mx-auto flex max-w-7xl items-center gap-2 px-5 py-4 md:px-8">
        <Logo />
        <nav className="ml-auto flex items-center gap-1 md:gap-3">
          <a className="hidden px-3 py-2 hover:text-cobalt md:block" href="#designs">Shop designs</a>
          <a className="hidden px-3 py-2 hover:text-cobalt md:block" href="#how">How it works</a>
          <a className="btn-quiet !min-h-11 !py-1.5" href={`${app}/sign-in`}>Sign in</a>
        </nav>
      </header>
      <main>
        <NameYourShop base={base.replace(/:\d+$/, "")} signUp={`${app}/sign-up`} />

        <section id="designs" className="mx-auto max-w-7xl scroll-mt-4 px-2.5 pt-20 md:px-4 md:pt-28">
          <div className="px-2.5 md:flex md:items-end md:justify-between md:gap-12 md:px-4">
            <h2 className="max-w-2xl text-[clamp(2.1rem,6.5vw,3.75rem)] leading-[1.02]">Dress it to match what you sell</h2>
            <p className="mt-4 max-w-sm text-lg text-soft md:mt-0">Pick a design now and swap it any day. Your products stay where they are.</p>
          </div>
          <ul className="mt-9 grid gap-2.5 md:mt-12 md:grid-cols-3 md:gap-4">
            {looks.map((look) => (
              <li key={look.name} className="flex flex-col overflow-hidden rounded-[1.75rem] px-6 pt-7 md:rounded-[2.25rem] md:px-8 md:pt-9" style={{ background: look.ground }}>
                <h3 className="text-3xl">{look.name}</h3>
                <p className="mb-8 mt-2 max-w-xs">{look.text}</p>
                <div className="mx-auto mt-auto aspect-[10/13] w-full max-w-[19rem] overflow-hidden rounded-t-[2.25rem] border-x-[7px] border-t-[7px] border-ink bg-ink">
                  <img src={look.src} width={look.width} height={look.height} alt={`A sample shop in the ${look.name} design`} loading="lazy" className="block h-auto w-full rounded-t-[1.8rem]" />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 px-2.5 text-soft md:px-4">These are sample shops with sample goods. Three more designs, Atelier, Counter and Aisle, are ready too.</p>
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
                <span aria-hidden className="font-display text-6xl font-semibold leading-none tracking-[-0.05em] text-coral md:text-8xl">{i + 1}</span>
                <div>
                  <h3 className="text-2xl md:mt-5">{title}</h3>
                  <p className="mt-2 max-w-sm text-soft">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="relative mx-2.5 overflow-hidden rounded-[1.75rem] bg-cobalt text-white md:mx-4 md:rounded-[2.5rem]">
          <Symbol className="ml-auto w-3/4 md:absolute md:right-0 md:top-1/2 md:w-[min(46%,38rem)] md:-translate-y-1/2" />
          <div className="px-6 pb-10 md:relative md:max-w-[52%] md:px-14 md:py-28">
            <h2 className="text-[clamp(2.1rem,6.5vw,3.75rem)] leading-[1.02]">Your shop stays yours</h2>
            <p className="mt-5 max-w-md text-lg">
              Each shop on EKI has its own address, its own look and its own records, kept apart from every other seller. You can close your shop or change its address whenever you like.
            </p>
            <a href={`${app}/sign-up`} className="mt-8 inline-flex min-h-12 items-center rounded-full bg-white px-7 font-medium text-ink hover:bg-mango">Start your shop</a>
          </div>
        </section>
      </main>
      <footer className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-10 text-soft md:px-8"><Logo className="h-8" /><p>Your market. Your world.</p></footer>
    </>
  );
}
