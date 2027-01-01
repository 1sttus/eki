import { shopColors } from "@/lib/color";
import type { Goods, Stall } from "@/modules/marketplace/service";
import { Demo } from "./parts";

/** The brand's line: mostly green, some yellow, a little red. */
export const Stripe = ({ className = "h-1" }: { className?: string }) => <span aria-hidden className={`stripe ${className}`} />;

/** A picture in the shape of the accent on the è. */
export const Accent = ({ image, className = "" }: { image: string; className?: string }) => <span aria-hidden className={`accent ${className}`}><img src={image} alt="" loading="lazy" /></span>;

export interface Front { goods: Goods; stall: Stall }
/** Online shops side by side, each open on one thing it sells. Pointing at one opens it wider; on a phone they slide under a finger. */
export function Screens({ fronts }: { fronts: Front[] }) {
  return (
    <ul className="screens" aria-label="Shops on the market">
      {fronts.map(({ goods: g, stall }, i) => (
        <li key={stall.id} className="screen">
          <a href={g.href} className="group flex h-full flex-col overflow-hidden rounded-[1.4rem] border border-line bg-white">
            <span className="block shrink-0 px-4 py-3" style={{ background: stall.color, color: shopColors(stall.color).onColor }}>
              <span className="block truncate text-lg font-semibold leading-tight">{stall.name}</span><span className="block truncate text-sm">{stall.address}</span>
            </span>
            <span className="relative block min-h-0 flex-1 overflow-hidden">
              <img src={g.image!.replace("w=480", "w=960")} alt="" fetchPriority={i ? undefined : "high"} loading={i > 2 ? "lazy" : undefined} className="absolute inset-0 h-full w-full object-cover" />
              {g.demo && <Demo className="absolute bottom-3 left-3" />}
            </span>
            <span className="flex shrink-0 items-baseline justify-between gap-4 px-4 py-3.5"><span className="min-w-0 truncate group-hover:underline">{g.name}</span><span className="shrink-0 font-semibold tabular-nums">{g.price}</span></span>
          </a>
        </li>
      ))}
    </ul>
  );
}
