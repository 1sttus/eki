import { shopColors } from "@/lib/color";

const line = { viewBox: "0 0 24 24", "aria-hidden": true, fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;
/** Stand in for goods that have no picture yet. */
const goods = ["M6 8h12l1 12H5L6 8ZM9 8V7a3 3 0 0 1 6 0v1", "M12 4 20 8v8l-8 4-8-4V8l8-4ZM4 8l8 4 8-4M12 12v8", "M4 12V5h7l9 9-7 7-9-9ZM8 9h.01", "M9 4 4 7l2 4 2-1v10h8V10l2 1 2-4-5-3a3 3 0 0 1-6 0Z"];
const Basket = () => <svg {...line} className="front-basket"><path d="M3 4h2.5l2 11h10l2-8H6.3M9 19.5h.01M16.5 19.5h.01" /></svg>;

/**
 * The picture of a shop whose owner has not uploaded one: the shop itself, open on a computer and on a phone, in its own colour and with its own goods.
 * It fills the box it is put in.
 */
export function DefaultFront({ name, color, images = [], address, className = "" }: { name: string; color: string; images?: string[]; address?: string; className?: string }) {
  const { tint, onColor } = shopColors(color);
  const tile = (i: number) => <span key={i} className="front-tile">{images[i] ? <img src={images[i]} alt="" loading="lazy" /> : <svg {...line}><path d={goods[i % goods.length]} /></svg>}</span>;
  return (
    <span aria-hidden className={`front ${className}`} style={{ "--c": color, "--on": onColor, "--tint": tint } as React.CSSProperties}>
      <span className="front-screen front-web">
        {address && <span className="front-address">{address}</span>}
        <span className="front-bar"><span className="truncate">{name}</span><Basket /></span>
        <span className="front-shelf">{[0, 1, 2].map(tile)}</span>
      </span>
      <span className="front-screen front-phone">
        <span className="front-bar"><span className="truncate">{name}</span></span>
        {tile(images[3] ? 3 : 0)}
        <span className="front-lines" /><span className="front-button" />
      </span>
    </span>
  );
}

/** The picture of a shop: the one its owner uploaded, or the default one. */
export const StoreFront = ({ picture, alt = "", className = "", ...rest }: { picture: string | null; alt?: string; name: string; color: string; images?: string[]; className?: string }) =>
  picture ? <img src={picture} alt={alt} loading="lazy" className={`${className} object-cover`} /> : <DefaultFront {...rest} className={className} />;
