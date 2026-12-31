import type { Metadata } from "next";
import { parseMoney } from "@/lib/money";
import { listAisles, mainCurrency, searchGoods, sorts, type Sort } from "@/modules/marketplace/service";
import { Sheet } from "@/components/phone";
import { aisleHref, GoodsGrid, Market, page as frame } from "../parts";

export const metadata: Metadata = { title: "Find", robots: { index: false } };
const PAGE = 40;
const one = (value: string | string[] | undefined, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export default async function Find({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const [aisles, money] = await Promise.all([listAisles(), mainCurrency()]);
  const q = one(query.q, 300), offer = query.offer === "1", ready = query.ready === "1";
  const kind = aisles.flatMap((a) => a.kinds.map((k) => ({ ...k, aisle: a }))).find((k) => k.key === query.kind);
  const aisle = kind?.aisle ?? aisles.find((a) => a.key === query.category);
  const sort: Sort = Object.hasOwn(sorts, one(query.sort, 10)) ? (one(query.sort, 10) as Sort) : "best";
  const at = Math.min(Math.max(Number.parseInt(one(query.page, 4), 10) || 1, 1), 500);
  const [min, max] = [query.min, query.max].map((v) => { const minor = parseMoney(one(v, 14), money?.decimals ?? 2); return minor === null ? null : { typed: one(v, 14), minor }; });
  const { goods, close, total } = await searchGoods({ q, category: aisle?.key, kind: kind?.key, minMinor: min?.minor, maxMinor: max?.minor, offer, ready, sort, limit: PAGE, page: at });

  const now = { q, category: aisle?.key ?? "", kind: kind?.key ?? "", min: min?.typed ?? "", max: max?.typed ?? "", offer: offer ? "1" : "", ready: ready ? "1" : "", sort: sort === "best" ? "" : sort };
  /** This page's address with some parts changed. Changing anything but the page goes back to the first one. */
  const link = (change: Partial<Record<keyof typeof now | "page", string>>) => {
    const text = new URLSearchParams(Object.entries({ ...now, ...change }).filter(([, v]) => v)).toString();
    return text ? `/find?${text}` : "/find";
  };
  const narrowed = Boolean(min || max || offer || ready);
  const limits = [min ?? max, offer, ready, aisle].filter(Boolean).length;
  const pages = Math.ceil(total / PAGE);
  const row = "flex min-h-11 items-center justify-between gap-3 leading-tight hover:text-market-deep aria-[current]:font-semibold aria-[current]:text-market-deep";
  const filters = (
    <>
      <nav aria-label="Categories">
        <h2 className="!font-sans text-lg !font-semibold !tracking-normal">Categories</h2>
        <ul className="mt-1.5">
          <li><a href={link({ category: "", kind: "" })} aria-current={aisle ? undefined : "page"} className={row}>Everything</a></li>
          {aisles.map((a) => (
            <li key={a.key}>
              <a href={link({ category: a.key, kind: "" })} aria-current={aisle?.key === a.key && !kind ? "page" : undefined} className={row}>{a.name}<span className="text-soft tabular-nums">{a.count}</span></a>
              {aisle?.key === a.key && a.kinds.length > 0 && <ul className="mb-2 border-l-2 border-line pl-3">{a.kinds.map((k) => <li key={k.key}><a href={link({ kind: k.key })} aria-current={kind?.key === k.key ? "page" : undefined} className={row}>{k.name}<span className="text-soft tabular-nums">{k.count}</span></a></li>)}</ul>}
            </li>
          ))}
        </ul>
      </nav>
      <form action="/find" className="mt-6 border-t border-line pt-5">
        {(["q", "category", "kind", "sort"] as const).map((name) => now[name] && <input key={name} type="hidden" name={name} value={now[name]} />)}
        <fieldset>
          <legend className="text-lg font-semibold">Price{money && ` (${money.currency})`}</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <label className="text-[15px]">Lowest<input name="min" inputMode="decimal" defaultValue={now.min} maxLength={14} className="input !px-3" /></label>
            <label className="text-[15px]">Highest<input name="max" inputMode="decimal" defaultValue={now.max} maxLength={14} className="input !px-3" /></label>
          </div>
        </fieldset>
        <label className="mt-3 flex min-h-11 items-center gap-3"><input type="checkbox" name="offer" value="1" defaultChecked={offer} className="h-5 w-5 accent-market-deep" />Price cut</label>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="ready" value="1" defaultChecked={ready} className="h-5 w-5 accent-market-deep" />Hide sold out</label>
        <button className="btn-dark mt-3 w-full">Show results</button>
        {narrowed && <p className="mt-3 text-center"><a className="link" href={link({ min: "", max: "", offer: "", ready: "" })}>Clear these</a></p>}
      </form>
    </>
  );
  return (
    <Market search q={q} category={aisle?.key} tab="categories">
      <main className="flex-1 pb-8 pt-3 md:pb-20 md:pt-8">
        <div className={frame}>
          {aisle && <nav aria-label="Where you are" className="mb-1 text-[15px]"><a className="link" href="/market">Market</a> / {kind ? <a className="link" href={aisleHref(aisle.key)}>{aisle.name}</a> : aisle.name}</nav>}
          <h1 className="break-words text-[clamp(2.1rem,5vw,3.8rem)]">{q ? `Results for ${q}` : (kind?.name ?? aisle?.name ?? (offer ? "Prices cut now" : "Everything on the market"))}</h1>
          <p className="mt-1 text-soft">{total === 1 ? "1 item" : `${total} items`}{q && aisle ? ` in ${kind?.name ?? aisle.name}` : ""}</p>
          {close && goods.length > 0 && <p className="mt-2 text-lg">Nothing matches all of that. These come close.</p>}
          <div className="mt-3 grid gap-6 md:mt-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
            <aside aria-label="Narrow it down" className="self-start pr-5 max-lg:hidden">{filters}</aside>
            <div className="min-w-0">
              <div className="z-20 mb-5 flex border-b border-line bg-white max-md:sticky max-md:top-[3.75rem] max-md:-mx-3 max-md:border-b max-md:border-line">
                <button type="button" popoverTarget="narrow" className="flex min-h-12 shrink-0 items-center gap-2 border-r border-line px-4 font-medium lg:hidden"><svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 7h16M7 12h10M10 17h4" /></svg>Filter{limits > 0 && <span className="grid h-5.5 min-w-5.5 place-items-center rounded-full bg-market-deep px-1 text-[13px] font-bold text-white">{limits}<span className="sr-only"> in use</span></span>}</button>
                {goods.length > 0 && <nav aria-label="Order" className="min-w-0 flex-1"><ul className="flex overflow-x-auto px-1.5 [scrollbar-width:none]">{Object.entries(sorts).map(([key, name]) => <li key={key}><a href={link({ sort: key === "best" ? "" : key })} aria-current={sort === key ? "page" : undefined} className="flex min-h-12 items-center whitespace-nowrap border-b-3 border-transparent px-3 hover:text-market-deep aria-[current]:border-market-deep aria-[current]:font-semibold">{q || key !== "best" ? name : "Mixed"}</a></li>)}</ul></nav>}
              </div>
              <Sheet id="narrow" title="Filter">{filters}</Sheet>
              {goods.length ? <GoodsGrid goods={goods} cols="grid-cols-2 sm:grid-cols-3 xl:grid-cols-4" /> : (
                <div className="bg-mint p-6 md:p-10">
                  <p className="max-w-lg text-lg">{at > 1 ? "There is nothing on this page." : narrowed ? "Nothing fits those limits. Clear them to see more." : q ? "No shop has that yet. Try fewer words, or ask for it in your own words and èki will suggest what comes close." : "Nothing is on sale here yet."}</p>
                  <p className="mt-6 flex flex-wrap gap-3">{at > 1 ? <a href={link({})} className="btn">First page</a> : narrowed ? <a href={link({ min: "", max: "", offer: "", ready: "" })} className="btn">Clear limits</a> : <a href="/market#ask-eki" className="btn">Ask èki</a>}<a href="/shops" className="btn-quiet">See the shops</a></p>
                </div>
              )}
              {pages > 1 && goods.length > 0 && (
                <nav aria-label="Pages" className="mt-7 flex items-center justify-center gap-5">
                  {at > 1 && <a href={link({ page: at === 2 ? "" : String(at - 1) })} className="btn-quiet">Previous</a>}
                  <span className="tabular-nums">Page {at} of {pages}</span>
                  {at < pages && <a href={link({ page: String(at + 1) })} className="btn-quiet">Next</a>}
                </nav>
              )}
            </div>
          </div>
        </div>
      </main>
    </Market>
  );
}
