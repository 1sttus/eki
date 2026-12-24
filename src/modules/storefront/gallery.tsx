import { Empty, Mark, Order, Picture, price, type Props } from "./parts";

const SHOWN = 6;
const two = (n: number) => String(n).padStart(2, "0");

/** Each of the first products has the screen to itself, numbered like works in a show. The rest follow as an index. */
export function Gallery(props: Props) {
  const { shop } = props;
  const { headline, description } = shop.profile;
  const shown = shop.products.slice(0, SHOWN);
  const rest = shop.products.slice(SHOWN);
  return (
    <>
      <header className="sticky top-0 z-10 flex items-baseline gap-4 bg-black px-4 py-3 md:px-6">
        <Mark {...props} className="h-8 w-8 self-center" />
        <h1 className="shrink-0 truncate text-3xl !leading-none tracking-[-0.03em] max-md:max-w-[52%]">{shop.name}</h1>
        <p className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-tight text-white/75">{headline}</p>
        <a href="#contact" className="py-1 text-[15px]">Contact</a>
      </header>
      <main>
        {!shop.products.length && <div className="px-5 py-24 [&_p]:text-white/75"><Empty /></div>}
        {shown.map((p, i) => (
          <section key={p.id} className="relative flex min-h-[calc(100svh-3.5rem)] flex-col justify-end overflow-hidden md:grid md:grid-cols-[3fr_2fr] md:justify-normal">
            <Picture {...props} p={p} first={i === 0} className="absolute inset-0 h-full w-full md:relative md:h-[calc(100svh-3.5rem)]" />
            <span aria-hidden className="absolute right-4 top-3 font-display text-8xl leading-none text-white [text-shadow:0_0_2rem_rgb(0_0_0/0.35)] md:left-6 md:right-auto md:text-[10rem]">{two(i + 1)}</span>
            <div className="relative m-2.5 flex min-h-64 flex-col bg-black p-4 md:m-0 md:justify-end md:p-10">
              <h2 className="break-words text-4xl tracking-[-0.02em] md:text-6xl">{p.name}</h2>
              <p className="mt-2 text-lg tabular-nums">{price(shop, p)}</p>
              {p.description && <p className="mt-4 max-w-md leading-snug text-white/80">{p.description}</p>}
              <div className="mt-auto flex items-end justify-between gap-4 pt-8 md:mt-0">
                <Order shop={shop} p={p} className="flex min-h-12 min-w-40 items-center border-b border-white pr-6 text-lg hover:bg-white hover:px-4 hover:text-black">Order this piece</Order>
                <span className="font-display text-3xl leading-none">{two(i + 1)}/{two(shop.products.length)}</span>
              </div>
            </div>
          </section>
        ))}
        {rest.length > 0 && (
          <ul className="grid grid-cols-2 gap-x-2.5 gap-y-10 px-2.5 py-16 md:grid-cols-4 md:px-6">
            {rest.map((p, i) => (
              <li key={p.id}>
                <Picture {...props} p={p} className="aspect-[4/5] w-full" />
                <h2 className="mt-3 break-words text-2xl"><span className="mr-2 text-white/60">{two(SHOWN + i + 1)}</span>{p.name}</h2>
                <p className="tabular-nums text-white/80">{price(shop, p)}</p>
                <Order shop={shop} p={p} className="mt-1 inline-flex min-h-11 items-center underline underline-offset-4">Order</Order>
              </li>
            ))}
          </ul>
        )}
        {description && <p className="mx-auto max-w-3xl whitespace-pre-line px-5 pt-20 font-display text-3xl leading-snug md:text-4xl">{description}</p>}
      </main>
    </>
  );
}
