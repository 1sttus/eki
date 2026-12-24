import { Logo } from "@/components/ui";
import { env } from "@/lib/env";
import { urlFor } from "@/lib/hosts";
import { NameYourShop } from "./name-your-shop";

export default function Landing() {
  const base = env.baseDomain;
  const app = urlFor(base, "app", "");
  return (
    <>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <a className="link" href={`${app}/sign-in`}>Sign in</a>
      </header>
      <main>
        <NameYourShop base={base.replace(/:\d+$/, "")} signUp={`${app}/sign-up`} />
        <section className="mx-auto max-w-6xl px-5 py-16 md:py-24">
          <h2 className="max-w-xl text-3xl md:text-4xl">From your name to an open shop</h2>
          <ol className="mt-10 grid gap-x-12 gap-y-10 md:grid-cols-3">
            {[
              ["Say what you sell", "Pick a category, add your phone number and claim an address customers can remember."],
              ["Make it look like yours", "Choose a design. Upload your logo and EKI picks out your colour from it."],
              ["Add products and open", "A photo, a name and a price is enough. Skip it and come back if you are busy."],
            ].map(([title, text], i) => (
              <li key={title} className="border-t-4 border-ink pt-4">
                <h3 className="text-2xl">{i + 1}. {title}</h3>
                <p className="mt-2 text-soft">{text}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="bg-sheet">
          <div className="mx-auto grid max-w-6xl gap-6 px-5 py-14 md:grid-cols-2 md:py-20">
            <h2 className="text-3xl md:text-4xl">Your shop stays yours</h2>
            <p className="max-w-prose text-lg">
              Each shop on EKI has its own address, its own look and its own records, kept apart from every other seller. You can close your shop or change its address whenever you like.
            </p>
          </div>
        </section>
      </main>
      <footer className="mx-auto max-w-6xl px-5 py-10 text-soft">EKI. Your market. Your world.</footer>
    </>
  );
}
