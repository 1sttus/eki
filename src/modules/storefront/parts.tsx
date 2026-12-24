import type { ReactNode } from "react";
import { Tile, Weave } from "@/components/ui";
import { formatMoney } from "@/lib/money";

export interface Product { id: string; name: string; description: string; priceMinor: number; currency: string; stock: number | null; imageId: string | null }
export interface ShopView {
  name: string;
  template: string;
  profile: { headline: string; description: string; phone: string; email: string; address: string; city: string; region: string; color: string; logoId: string | null };
  country: { currencyDecimals: number; locale: string; dialCode: string };
  products: Product[];
}
export interface Props { shop: ShopView; media: string }

export const price = (shop: ShopView, p: Product) => formatMoney(p.priceMinor, p.currency, shop.country.currencyDecimals, shop.country.locale);
export const SoldOut = ({ p }: { p: Product }) => (p.stock === 0 ? <span className="font-semibold opacity-75">Sold out</span> : null);

export function Photo({ shop, media, p, className }: Props & { p: Product; className: string }) {
  return p.imageId ? <img src={media + p.imageId} alt={p.name} loading="lazy" className={`${className} object-cover`} /> : <Weave color={shop.profile.color} className={className} />;
}
export const Mark = ({ shop, media, className }: Props & { className: string }) =>
  shop.profile.logoId ? <img src={media + shop.profile.logoId} alt="" className={`${className} object-contain ${shop.template === "atelier" ? "object-left" : ""}`} /> : null;
export const Empty = () => <p className="py-10 text-lg text-soft">Products are on their way. Get in touch to ask what is available today.</p>;

/** Links that reach the seller. Checkout arrives in a later phase, so an order is a message with the details filled in. */
export function reach(shop: ShopView) {
  const tel = shop.profile.phone.replace(/[^\d+]/g, "");
  const chat = tel.startsWith("+") ? tel.slice(1) : tel.startsWith("0") ? shop.country.dialCode.slice(1) + tel.slice(1) : tel;
  const { email } = shop.profile;
  return {
    chat: tel ? `https://wa.me/${chat}` : null,
    call: tel ? `tel:${tel}` : null,
    order: (p: Product) => {
      const text = encodeURIComponent(`Hello ${shop.name}, I would like to order: ${p.name} (${price(shop, p)}).`);
      if (tel) return `https://wa.me/${chat}?text=${text}`;
      return email ? `mailto:${email}?subject=${encodeURIComponent(p.name)}&body=${text}` : "#contact";
    },
  };
}

/** The order link for one product, or a plain "Sold out". */
export function Order({ shop, p, className, children = "Order" }: { shop: ShopView; p: Product; className: string; children?: ReactNode }) {
  if (p.stock === 0) return <SoldOut p={p} />;
  return <a href={reach(shop).order(p)} rel="noreferrer" aria-label={`Order ${p.name}`} className={className}>{children}</a>;
}

/** A product's photo, or the shop's colour and the first letter of its name. */
export function Picture({ shop, media, p, className, first }: Props & { p: Product; className: string; first?: boolean }) {
  return p.imageId ? <img src={media + p.imageId} alt={p.name} loading={first ? "eager" : "lazy"} className={`${className} object-cover`} /> : <Tile color={shop.profile.color} name={p.name} className={className} />;
}

export function Contact({ shop, dark = false }: { shop: ShopView; dark?: boolean }) {
  const { phone, email, address, city, region } = shop.profile;
  const place = [address, city, region].filter(Boolean).join(", ");
  const { chat, call } = reach(shop);
  const quiet = `btn-quiet ${dark ? "!border-white/50 !text-white hover:!bg-white/10" : ""}`;
  return (
    <footer id="contact" className={dark ? "py-16" : "mt-16 flex-1 py-12"} style={dark ? undefined : { background: "var(--shop-tint)" }}>
      <div className="mx-auto max-w-5xl px-5">
        <h2 className="break-words text-3xl">Talk to {shop.name}</h2>
        {place && <p className="mt-3">{place}</p>}
        <div className="mt-5 flex flex-wrap gap-3">
          {chat && <a className={dark ? "btn !bg-white !text-black hover:!bg-white/85" : "btn !bg-(--shop-strong)"} href={chat} rel="noreferrer">Message on WhatsApp</a>}
          {call && <a className={quiet} href={call}>Call {phone}</a>}
          {email && <a className={`${quiet} break-all`} href={`mailto:${email}`}>Email {email}</a>}
        </div>
        <p className={`mt-10 ${dark ? "text-white/60" : "text-soft"}`}>Made with EKI</p>
      </div>
    </footer>
  );
}
