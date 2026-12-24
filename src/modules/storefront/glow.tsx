import { Empty, Mark, Order, Picture, price, reach, SoldOut, type Product, type Props } from "./parts";

const Plus = () => <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>;

function Card(props: Props & { p: Product; floating?: boolean }) {
  const { shop, p, floating } = props;
  const Name = floating ? "p" : "h2";
  return (
    <div className={floating ? "rounded-[1.25rem] bg-white p-1.5 text-ink" : ""}>
      <Picture {...props} className={`w-full ${floating ? "aspect-[4/3] rounded-[0.95rem]" : "aspect-[4/5] rounded-[1.5rem]"}`} />
      <div className={`flex items-end justify-between gap-2 ${floating ? "px-2 pb-1.5 pt-2" : "pt-3"}`}>
        <div className="min-w-0">
          <Name className={floating ? "truncate text-[15px] font-medium leading-snug" : "break-words text-lg font-medium leading-snug tracking-normal"}>{p.name}</Name>
          <p className="text-soft">{price(shop, p)}</p>
          {!floating && p.description && <p className="mt-1 text-[15px] leading-snug text-soft">{p.description}</p>}
        </div>
        {p.stock === 0 ? <SoldOut p={p} /> : <Order shop={shop} p={p} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-white hover:bg-(--shop-strong)"><Plus /></Order>}
      </div>
    </div>
  );
}

/** One photo fills a rounded stage. The headline sits low on the left, with products floating on the right. */
export function Glow(props: Props) {
  const { shop } = props;
  const { headline, description } = shop.profile;
  const lead = shop.products.find((p) => p.imageId);
  const floating = shop.products.filter((p) => p !== lead).slice(0, 3);
  const { chat } = reach(shop);
  return (
    <>
      <header className="flex items-center gap-3 px-4 pb-1 pt-3 md:px-6 md:pt-4">
        <Mark {...props} className="h-9 w-9 rounded-lg" />
        <p className="min-w-0 flex-1 truncate font-display text-xl font-semibold [font-stretch:115%]">{shop.name}</p>
        <a href="#products" className="hidden px-3 py-2 font-medium md:block">Shop</a>
        <a href={chat ?? "#contact"} className="btn-dark !min-h-11 shrink-0 !px-5 !py-2">Message us</a>
      </header>
      <main>
        <section className="relative m-2.5 flex min-h-[min(48rem,86svh)] flex-col justify-end overflow-hidden rounded-[1.75rem] bg-(--shop-strong) text-white md:m-4 md:min-h-[min(50rem,84svh)] md:rounded-[2.25rem]">
          {lead && <Picture {...props} p={lead} first className="absolute inset-x-0 top-0 h-[52%] w-full md:h-full" />}
          <div aria-hidden className="absolute inset-0 [--clear:78%] [--mid:58%] [--solid:47%] md:[--clear:74%] md:[--mid:42%] md:[--solid:8%]" style={{ background: "linear-gradient(to top, color-mix(in srgb, var(--shop-strong) 70%, #000) var(--solid), color-mix(in srgb, var(--shop-strong) 62%, transparent) var(--mid), transparent var(--clear))" }} />
          <div className="relative grid gap-7 pb-3 pt-64 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:items-end md:gap-10 md:p-9">
            <div className="px-5 md:px-0">
              <h1 className="break-words text-[clamp(2.4rem,9.5vw,4.4rem)] !font-medium leading-[1.02]">{headline || shop.name}</h1>
              {description && <p className="mt-4 line-clamp-4 max-w-md whitespace-pre-line text-lg leading-snug">{description}</p>}
              <a href="#products" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-white px-6 font-medium text-ink hover:bg-(--shop-tint)">See everything</a>
            </div>
            {floating.length > 0 && (
              <ul className="flex snap-x scroll-px-3 gap-2.5 overflow-x-auto px-3 [scrollbar-width:none] md:grid md:grid-cols-3 md:overflow-visible md:px-0">
                {floating.map((p) => <li key={p.id} className="w-[44%] shrink-0 snap-start md:w-auto"><Card {...props} p={p} floating /></li>)}
              </ul>
            )}
          </div>
        </section>
        <section id="products" className="mx-auto max-w-6xl scroll-mt-4 px-4 pt-10 md:px-6 md:pt-16">
          {!shop.products.length && <Empty />}
          <ul className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-6 md:gap-y-12 lg:grid-cols-4">
            {shop.products.map((p) => <li key={p.id}><Card {...props} p={p} /></li>)}
          </ul>
        </section>
      </main>
    </>
  );
}
