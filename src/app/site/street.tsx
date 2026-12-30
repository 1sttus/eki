import { shopColors } from "@/lib/color";
import type { Goods, Stall } from "@/modules/marketplace/service";
import { Demo } from "./parts";

/** The market's awning. One hangs over every shop, in that shop's own colour. */
export const Awning = ({ color = "#007A43", className = "" }: { color?: string; className?: string }) => <span aria-hidden className={`awning ${className}`} style={{ "--awning": color } as React.CSSProperties} />;

/** A picture in the shape of the accent on the è. */
export const Accent = ({ image, className = "" }: { image: string; className?: string }) => <span aria-hidden className={`accent ${className}`}><img src={image} alt="" loading="lazy" /></span>;

export interface Front { goods: Goods; stall: Stall }
/** Shops side by side, each with one thing in its window. Pointing at one opens it wider; on a phone the street moves under a finger. */
export function Street({ fronts }: { fronts: Front[] }) {
  return (
    <ul className="street" aria-label="Shops on the market">
      {fronts.map(({ goods: g, stall }, i) => (
        <li key={stall.id} className="stall" style={{ "--i": i } as React.CSSProperties}>
          <a href={g.href} className="group flex h-full flex-col" style={{ background: shopColors(stall.color).tint }}>
            <Awning color={stall.color} className="relative z-10 -mb-5 h-16 shrink-0 md:h-20" />
            <span className="relative block min-h-0 flex-1 overflow-hidden">
              <img src={g.image!.replace("w=480", "w=960")} alt="" fetchPriority={i ? undefined : "high"} loading={i > 2 ? "lazy" : undefined} className="absolute inset-0 h-full w-full object-cover" />
              {g.demo && <Demo className="absolute bottom-3 left-3" />}
            </span>
            <span className="block shrink-0 bg-white px-1 pb-1 pt-4">
              <span className="block truncate font-display text-[1.7rem] leading-tight md:text-[2rem]">{stall.name}</span>
              <span className="mt-1 flex items-baseline justify-between gap-4"><span className="min-w-0 truncate text-soft group-hover:underline">{g.name}</span><span className="shrink-0 font-semibold tabular-nums">{g.price}</span></span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
