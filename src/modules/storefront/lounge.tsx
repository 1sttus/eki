import { Empty, Mark, Order, Picture, price, reach, type Product, type Props } from "./parts";

const pill = "inline-flex min-h-11 items-center justify-center rounded-full bg-(--shop) px-5 font-display text-lg font-semibold text-(--shop-on) hover:brightness-95";

function Card(props: Props & { p: Product; big?: boolean }) {
  const { shop, p, big } = props;
  return (
    <article className="flex h-full flex-col rounded-[2rem] bg-white p-2.5">
      <Picture {...props} first={big} className={`w-full rounded-[1.5rem] ${big ? "aspect-[4/5]" : "aspect-square"}`} />
      <div className="flex flex-1 flex-col px-2 pb-1.5 pt-3">
        <h2 className={`break-words ${big ? "text-2xl" : "text-xl"}`}>{p.name}</h2>
        {big && p.description && <p className="mt-1 line-clamp-2 text-[15px] leading-snug text-soft">{p.description}</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          <p className="font-display text-xl font-bold">{price(shop, p)}</p>
          <Order shop={shop} p={p} className={pill} />
        </div>
      </div>
    </article>
  );
}

/** The shop's name fills the width behind a row of large cards, and the ways to reach the shop stay under the thumb. */
export function Lounge(props: Props) {
  const { shop } = props;
  const { headline, description } = shop.profile;
  const { chat, call } = reach(shop);
  const longest = Math.max(...shop.name.split(/\s+/).map((w) => w.length), 4);
  const first = shop.products.slice(0, 4);
  const rest = shop.products.slice(4);
  const tab = "flex min-h-12 flex-1 items-center justify-center rounded-full px-4 font-medium";
  return (
    <div className="flex flex-1 flex-col bg-(--shop-tint) [&+footer]:mt-0 [&+footer]:pb-28 md:[&+footer]:pb-12 [&+footer>div]:max-w-6xl">
      <header className="overflow-hidden rounded-b-[2.5rem] bg-(--shop) pb-52 text-(--shop-on) md:pb-72">
        <div className="mx-auto max-w-6xl px-5 pt-6">
          <Mark {...props} className="mb-5 h-14 w-14 rounded-2xl bg-white p-1.5" />
          <h1 className="!font-extrabold !leading-[0.82] tracking-[-0.045em]" style={{ fontSize: `clamp(2.75rem, ${Math.min(26, 150 / longest)}vw, ${Math.min(12.5, 96 / longest, Math.max(7, 122 / shop.name.length))}rem)` }}>{shop.name}</h1>
          {headline && <p className="mt-6 max-w-xl font-display text-2xl font-semibold leading-tight md:text-3xl">{headline}</p>}
        </div>
      </header>
      <main className="mx-auto -mt-44 w-full max-w-6xl md:-mt-60">
        {!shop.products.length && <div className="mx-5 rounded-[2rem] bg-white px-6"><Empty /></div>}
        <ul className="flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 [scrollbar-width:none] md:grid md:grid-cols-4 md:gap-4">
          {first.map((p) => <li key={p.id} className="w-[74%] shrink-0 snap-start sm:w-[42%] md:w-auto"><Card {...props} p={p} big /></li>)}
        </ul>
        {description && <p className="mx-5 mt-12 max-w-2xl whitespace-pre-line font-display text-2xl font-medium leading-snug md:mt-16 md:text-3xl">{description}</p>}
        {rest.length > 0 && (
          <ul className="grid grid-cols-1 gap-3 px-5 pt-12 min-[420px]:grid-cols-2 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
            {rest.map((p) => <li key={p.id}><Card {...props} p={p} /></li>)}
          </ul>
        )}
        <div className="h-14" />
      </main>
      {(chat || call) && (
        <nav aria-label="Reach the shop" className="fixed inset-x-4 bottom-4 z-10 flex gap-1 rounded-full bg-ink p-1.5 text-white md:hidden">
          {chat && <a href={chat} rel="noreferrer" className={`${tab} bg-(--shop) !text-(--shop-on)`}>WhatsApp</a>}
          {call && <a href={call} className={tab}>Call</a>}
          <a href="#contact" className={tab}>Contact</a>
        </nav>
      )}
    </div>
  );
}
