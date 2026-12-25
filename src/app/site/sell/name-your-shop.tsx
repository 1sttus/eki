"use client";
import { useTyped } from "@/components/typed";
import { suggestSlug } from "@/modules/stores/slug";
import stall from "./stall.webp";

/** The opening: a market stall whose sign carries whatever name the visitor types. */
export function NameYourShop({ around, signUp }: { around: { before: string; after: string }; signUp: string }) {
  const [name, setName, box] = useTyped();
  const address = around.before + (suggestSlug(name) || "your-shop") + around.after;
  const sign = name.trim() || "Your shop";
  return (
    <section className="relative mx-2.5 overflow-hidden rounded-[1.75rem] text-white md:mx-4 md:rounded-[2.5rem]" style={{ background: "linear-gradient(#1626cc, #2336ff 38%, #7d97ff)" }}>
      <div className="mx-auto grid max-w-7xl grid-cols-1 lg:min-h-[min(48rem,calc(100svh-6.5rem))] lg:gap-4 lg:pl-10 lg:grid-cols-[35.5rem_minmax(0,1fr)]">
        <div className="px-5 pt-9 md:px-10 md:pt-14 lg:self-center lg:px-0 lg:pb-28 lg:pt-10">
          <h1 className="text-[clamp(2.5rem,10.5vw,4.6rem)] leading-[0.98] tracking-[-0.045em]">Get your own shop on EKI, free</h1>
          <form action={signUp} className="mt-7 max-w-lg">
            <label htmlFor="shop" className="mb-2 block text-lg">What is your shop called?</label>
            <div className="flex flex-col gap-2 rounded-[1.75rem] bg-white p-1.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-mango sm:flex-row sm:rounded-full">
              <input ref={box} id="shop" name="shop" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="organization" placeholder="Mama Tega Fabrics" className="min-h-12 w-full min-w-0 flex-1 rounded-full px-5 text-lg text-ink placeholder:text-soft focus:outline-none" />
              <button className="btn-dark shrink-0">Open your shop</button>
            </div>
          </form>
        </div>
        <div className="relative mx-auto w-full max-w-[52rem] self-end [container-type:inline-size]" aria-hidden>
          <div className="absolute bottom-0 left-1/2 h-[15.4%] w-[300vw] -translate-x-1/2 bg-gradient-to-b from-[#e4e9ff] to-[#c3ceff]" />
          <img src={stall.src} width={stall.width} height={stall.height} alt="" className="relative block h-auto w-full [mask-image:linear-gradient(90deg,transparent,#000_4%,#000_95.5%,transparent)]" fetchPriority="high" />
          <div className="absolute flex flex-col items-center justify-center text-center text-ink" style={{ left: "22%", top: "9.9%", width: "56%", height: "15.9%" }}>
            <p className="max-w-full truncate px-[1cqw] font-semibold leading-[1.15] tracking-[-0.035em]" style={{ fontSize: `${Math.max(2.9, Math.min(6.4, 84 / sign.length))}cqw` }}>{sign}</p>
            <p className="max-w-full truncate px-[1cqw] leading-tight text-cobalt" style={{ fontSize: `${Math.max(1.9, Math.min(2.7, 82 / address.length))}cqw` }}>{address}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
