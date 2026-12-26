/** A shop on a phone: its own tabs at the foot, in its own colours, and one slim bar at the top of every page but the first. */
import { Back, Leaving } from "@/components/phone";
import { tab, TabBar, TabIcon } from "@/components/tabs";
import { BagButton } from "./bag";
import { Icon, reach, type Props, type View } from "./parts";

export function PhoneBar({ shop, base, view }: Props & { view: View }) {
  const q = view.kind === "list" ? view.q : "";
  return (
    <header className="app-bar sticky top-0 z-20 flex items-center gap-1 border-b border-(--line) bg-(--page) px-2 py-2 text-(--ink) md:hidden">
      <Back href={view.kind === "product" ? `${base}/shop` : base || "/"} />
      {view.kind === "product" ? <a href={base || "/"} className="min-w-0 flex-1 truncate font-display text-lg font-bold">{shop.name}</a> : (
        <form action={`${base}/shop`} role="search" className="relative min-w-0 flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-3 h-5 w-5" />
          <input type="search" name="q" defaultValue={q} maxLength={60} placeholder={`Search ${shop.name}`} aria-label="Search this shop" className="min-h-11 w-full rounded-[min(var(--card-r),1.5rem)] border border-(--line) bg-(--tile) pl-11 pr-3 placeholder:text-(--muted)" />
        </form>
      )}
      {view.kind === "product" && <><a href={`${base}/shop`} aria-label="Search" className="grid h-11 w-11 place-items-center"><Icon name="search" /></a><BagButton className="grid h-11 w-11 place-items-center"><Icon name="bag" /></BagButton></>}
    </header>
  );
}

/** A product page has no tabs. Its price and "Add to cart" take that place. */
export function ShopTabs({ shop, base, view, market }: Props & { view: View; market: string }) {
  if (view.kind === "product" && view.product.stock !== 0) return <Leaving />;
  const { chat } = reach(shop);
  const look = `${tab} text-(--muted) aria-[current]:font-semibold aria-[current]:text-(--ink)`;
  return (
    <TabBar label="Shop" className="border-t border-(--line) bg-(--page)">
      <Leaving />
      <a href={base || "/"} aria-current={view.kind === "home" ? "page" : undefined} className={look}><TabIcon name="home" />Home</a>
      <a href={`${base}/shop`} aria-current={view.kind === "list" ? "page" : undefined} className={look}><TabIcon name="grid" />Shop all</a>
      {view.kind !== "product" && <BagButton badge="left-1/2 top-1 ml-1" className={look}><Icon name="bag" />Cart</BagButton>}
      {chat && <a href={chat} rel="noreferrer" className={look}><TabIcon name="chat" />Chat</a>}
      <a href={market} className={look}><TabIcon name="shop" />More shops</a>
    </TabBar>
  );
}
