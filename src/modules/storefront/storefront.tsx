import type { CSSProperties } from "react";
import { Weave } from "@/components/ui";
import { shopColors } from "@/lib/color";
import { formatMoney } from "@/lib/money";

interface Product { id: string; name: string; description: string; priceMinor: number; currency: string; stock: number | null; imageId: string | null }
export interface ShopView {
  name: string;
  template: string;
  profile: { headline: string; description: string; phone: string; email: string; address: string; city: string; region: string; color: string; logoId: string | null };
  country: { currencyDecimals: number; locale: string; dialCode: string };
  products: Product[];
}
interface Props { shop: ShopView; media: string }

const price = (shop: ShopView, p: Product) => formatMoney(p.priceMinor, p.currency, shop.country.currencyDecimals, shop.country.locale);
const SoldOut = ({ p }: { p: Product }) => (p.stock === 0 ? <span className="font-semibold text-soft">Sold out</span> : null);

function Photo({ shop, media, p, className }: Props & { p: Product; className: string }) {
  return p.imageId ? <img src={media + p.imageId} alt={p.name} loading="lazy" className={`${className} object-cover`} /> : <Weave color={shop.profile.color} className={className} />;
}
const Mark = ({ shop, media, className }: Props & { className: string }) =>
  shop.profile.logoId ? <img src={media + shop.profile.logoId} alt="" className={`${className} object-contain ${shop.template === "atelier" ? "object-left" : ""}`} /> : null;
const Empty = () => <p className="py-10 text-lg text-soft">Products are on their way. Get in touch to ask what is available today.</p>;

function Contact({ shop }: { shop: ShopView }) {
  const { phone, email, address, city, region } = shop.profile;
  const place = [address, city, region].filter(Boolean).join(", ");
  const tel = phone.replace(/[^\d+]/g, "");
  const chat = tel.startsWith("+") ? tel.slice(1) : tel.startsWith("0") ? shop.country.dialCode.slice(1) + tel.slice(1) : tel;
  return (
    <footer id="contact" className="mt-16 flex-1 py-12" style={{ background: "var(--shop-tint)" }}>
      <div className="mx-auto max-w-5xl px-5">
        <h2 className="text-3xl">Talk to {shop.name}</h2>
        {place && <p className="mt-3">{place}</p>}
        <div className="mt-5 flex flex-wrap gap-3">
          {phone && <a className="btn !bg-(--shop-strong)" href={`https://wa.me/${chat}`} rel="noreferrer">Message on WhatsApp</a>}
          {phone && <a className="btn-quiet" href={`tel:${tel}`}>Call {phone}</a>}
          {email && <a className="btn-quiet break-all" href={`mailto:${email}`}>Email {email}</a>}
        </div>
        <p className="mt-10 text-soft">Made with EKI</p>
      </div>
    </footer>
  );
}

/** Photo-led: a tall opening, then products at alternating sizes. */
function Atelier(props: Props) {
  const { shop, media } = props;
  const { headline, description, color } = shop.profile;
  const lead = shop.products.find((p) => p.imageId);
  return (
    <>
      <header className="relative">
        {lead ? <Photo {...props} p={lead} className="h-[62vh] w-full" /> : <Weave color={color} scale={2} className="h-[46vh] w-full" />}
        <div className="mx-auto max-w-5xl px-5">
          <div className="relative -mt-20 w-fit max-w-full bg-white pr-6 pt-6 md:pr-12">
            <Mark {...props} className="mb-4 h-16 w-16" />
            <h1 className="break-words text-[clamp(2.5rem,8vw,5rem)] font-extrabold leading-none tracking-[-0.03em]">{headline || shop.name}</h1>
            {headline && <p className="mt-3 font-display text-xl font-semibold text-(--shop-strong)">{shop.name}</p>}
          </div>
          {description && <p className="mt-6 max-w-prose whitespace-pre-line text-xl">{description}</p>}
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 pt-14">
        {!shop.products.length && <Empty />}
        <ul className="grid gap-x-8 gap-y-14 md:grid-cols-6">
          {shop.products.map((p, i) => (
            <li key={p.id} className={i % 4 === 0 || i % 4 === 3 ? "md:col-span-4" : "md:col-span-2 md:self-end"}>
              <Photo {...props} p={p} className="aspect-[4/5] w-full md:aspect-auto md:h-[26rem]" />
              <h2 className="mt-3 text-2xl">{p.name}</h2>
              <p className="flex gap-4 text-lg"><span className="font-semibold text-(--shop-strong)">{price(shop, p)}</span><SoldOut p={p} /></p>
              {p.description && <p className="mt-1 text-soft">{p.description}</p>}
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}

/** Menu-led: names and prices joined by a dotted line, readable at arm's length. */
function Counter(props: Props) {
  const { shop } = props;
  const { headline, description, color } = shop.profile;
  return (
    <>
      <Weave color={color} className="h-16" />
      <main className="mx-auto max-w-2xl px-5 pt-10">
        <header className="mb-10 text-center">
          <Mark {...props} className="mx-auto mb-5 h-24 w-24" />
          <h1 className="break-words text-5xl font-extrabold">{shop.name}</h1>
          {headline && <p className="mt-3 text-2xl text-(--shop-strong)">{headline}</p>}
          {description && <p className="mx-auto mt-4 max-w-prose whitespace-pre-line text-soft">{description}</p>}
        </header>
        {!shop.products.length && <div className="text-center"><Empty /></div>}
        <ul className="space-y-7">
          {shop.products.map((p) => (
            <li key={p.id} className="flex gap-4">
              {p.imageId && <Photo {...props} p={p} className="h-20 w-20 shrink-0 rounded-full" />}
              <div className="min-w-0 flex-1 self-center">
                <div className="flex items-baseline gap-2 font-display text-xl font-semibold">
                  <h2 className="min-w-0 break-words">{p.name}</h2>
                  <span aria-hidden className="min-w-4 flex-1 border-b-2 border-dotted border-soft" />
                  <span className="text-(--shop-strong)">{price(shop, p)}</span>
                </div>
                {p.description && <p className="mt-0.5 text-soft">{p.description}</p>}
                <SoldOut p={p} />
              </div>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}

/** Range-led: a solid colour bar and a tight grid, two across on a phone. */
function Aisle(props: Props) {
  const { shop } = props;
  const { headline, description } = shop.profile;
  return (
    <>
      <header className="bg-(--shop) px-4 py-4 text-(--shop-on)">
        <div className="mx-auto flex max-w-5xl items-center gap-3">
          <Mark {...props} className="h-11 w-11 rounded-md bg-white p-1" />
          <h1 className="min-w-0 flex-1 truncate text-2xl">{shop.name}</h1>
          <a href="#contact" className="font-semibold underline underline-offset-4">Contact</a>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pt-6">
        {(headline || description) && <div className="mb-7">{headline && <p className="font-display text-2xl font-bold">{headline}</p>}{description && <p className="mt-1 max-w-prose whitespace-pre-line text-soft">{description}</p>}</div>}
        {!shop.products.length && <Empty />}
        <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
          {shop.products.map((p) => (
            <li key={p.id}>
              <Photo {...props} p={p} className="aspect-square w-full rounded-md" />
              <p className="mt-2 font-display text-lg font-bold text-(--shop-strong)">{price(shop, p)}</p>
              <h2 className="font-sans text-base font-medium leading-snug">{p.name}</h2>
              <SoldOut p={p} />
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}

const layouts: Record<string, typeof Atelier> = { atelier: Atelier, counter: Counter, aisle: Aisle };

export function Storefront(props: Props) {
  const c = shopColors(props.shop.profile.color);
  const Layout = layouts[props.shop.template] ?? Aisle;
  const style = { "--shop": c.color, "--shop-strong": c.strong, "--shop-tint": c.tint, "--shop-on": c.onColor } as CSSProperties;
  return <div style={style} className="flex min-h-dvh flex-col [&>main]:w-full"><Layout {...props} /><Contact shop={props.shop} /></div>;
}
