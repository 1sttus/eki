import { Add, Block, Grid, Picture, Price, productPath, sectionPath, sectionsOf, wide, type Props } from "./parts";
import { all, Cover, Empty, leads, newest } from "./shelves";
import { sized } from "./trades";

/** Dark and dressed up: the caption crosses a tall picture, then portraits of each section and two pieces given room. */
export function Parlour(props: Props) {
  const { shop, base } = props;
  const { headline, description, coverId } = shop.profile;
  const items = leads(shop.products);
  const [lead, ...others] = items;
  const pair = others.filter((p) => p.imageId).slice(0, 2);
  const names = sectionsOf(items).slice(0, 8);
  const tall = "absolute inset-0 h-full w-full object-cover";
  return (
    <main>
      <section className="overflow-hidden bg-(--ink) text-(--page)">
        <div className={`${wide} grid gap-7 pb-4 pt-8 md:grid-cols-[minmax(0,1fr)_minmax(0,40%)] md:gap-6 md:py-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)_11rem]`}>
          <div className="relative z-10 min-w-0 self-center md:py-20">
            <h1 className="break-words !font-normal !leading-[0.98] !tracking-[-0.03em] md:-mr-28" style={sized(headline, 6.5)}>{headline}</h1>
            {description && <p className="mt-4 line-clamp-2 max-w-md text-lg md:mt-6 md:line-clamp-4">{description}</p>}
            <a href={`${base}/shop`} className="mt-5 inline-flex min-h-13 md:mt-8 items-center border border-current/40 px-8 text-lg font-medium hover:border-transparent hover:bg-(--shop) hover:text-(--shop-on)">Shop all</a>
          </div>
          {(coverId || lead) && (
            <div className="relative aspect-square bg-(--tile) md:aspect-auto md:min-h-[min(44rem,82svh)]">
              {coverId ? <Cover {...props} className={tall} /> : lead && <a href={base + productPath(lead)} aria-label={lead.name} className="absolute inset-0"><Picture {...props} p={lead} first className="h-full w-full object-cover" /></a>}
              {/* Keeps the caption readable where it crosses the photo. */}
              <div aria-hidden className="pointer-events-none absolute inset-0 bg-linear-to-r from-(--ink)/90 via-(--ink)/60 via-32% to-transparent max-md:hidden" />
            </div>
          )}
          {others[0] && (
            <a href={base + productPath(others[0])} className="group hidden self-end pb-14 lg:block">
              <Picture {...props} p={others[0]} className="aspect-square w-full" />
              <span className="mt-3 line-clamp-2 font-medium leading-snug group-hover:underline group-hover:underline-offset-4">{others[0].name}</span>
              <Price shop={shop} p={{ ...others[0], wasPriceMinor: null }} />
            </a>
          )}
        </div>
      </section>
      {!items.length && <Empty {...props} />}
      {names.length > 1 && (
        <nav aria-label="Sections" className={`${wide} pt-12 md:pt-16`}>
          <ul className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:gap-5 md:px-0">
            {names.map((name) => (
              <li key={name} className="w-44 shrink-0 snap-start md:min-w-52 md:flex-1">
                <a href={base + sectionPath(name)} className={`group relative block aspect-[3/4] overflow-hidden bg-(--tile) text-white ${names.length < 4 ? "md:aspect-[3/2]" : ""}`}>
                  <Picture {...props} p={{ ...leads(items.filter((p) => p.section === name))[0]!, name }} className="h-full w-full transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none" />
                  <span aria-hidden className="absolute inset-0 bg-linear-to-t from-black/75 via-black/10 to-transparent" />
                  <span className="absolute inset-x-3 bottom-5 truncate text-center font-display text-xl font-medium underline-offset-4 group-hover:underline">{name}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {items.length > 0 && <Block title="New in" more={items.length > 8 ? all : undefined} base={base}><Grid {...props} ratio="aspect-square" items={newest(items).slice(0, 8)} /></Block>}
      {pair.length === 2 && (
        <section className={`${wide} grid gap-4 pt-16 md:gap-6 md:pt-24 lg:grid-cols-2`}>
          {pair.map((p) => (
            <article key={p.id} className="grid bg-(--tile) sm:grid-cols-2">
              <a href={base + productPath(p)} aria-label={p.name} className="block"><Picture {...props} p={p} className="aspect-square h-full w-full mix-blend-multiply" /></a>
              <div className="flex flex-col items-start justify-center p-6 md:p-8">
                <h2 className="break-words text-3xl">{p.name}</h2>
                {p.description && <p className="mt-3 line-clamp-4 text-(--muted)">{p.description}</p>}
                <Price shop={shop} p={p} className="mt-3 text-lg font-medium" />
                {p.stock !== 0 && <Add p={p} base={base} className="mt-6 inline-flex min-h-12 items-center border border-(--ink) px-6 font-medium hover:bg-(--ink) hover:text-(--page)">Add to cart</Add>}
              </div>
            </article>
          ))}
        </section>
      )}
      {items.length > 8 && <Block title="Everything" more={items.length > 12 ? all : undefined} base={base}><Grid {...props} ratio="aspect-square" items={items.slice(0, 12)} /></Block>}
    </main>
  );
}
