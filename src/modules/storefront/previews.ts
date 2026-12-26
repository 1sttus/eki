import type { StaticImageData } from "next/image";
import market from "./previews/market.webp";
import aisle from "./previews/aisle.webp";
import atelier from "./previews/atelier.webp";
import counter from "./previews/counter.webp";
import gallery from "./previews/gallery.webp";
import glow from "./previews/glow.webp";
import lounge from "./previews/lounge.webp";
import runway from "./previews/runway.webp";
import grill from "./previews/grill.webp";
import oven from "./previews/oven.webp";
import harvest from "./previews/harvest.webp";
import signal from "./previews/signal.webp";
import remedy from "./previews/remedy.webp";
import locket from "./previews/locket.webp";
import depot from "./previews/depot.webp";
import parlour from "./previews/parlour.webp";
import type { LayoutKey } from "./catalogue";

/** Pictures of the real designs, filled with sample goods. */
export const previews: Record<LayoutKey, StaticImageData> = { market, glow, lounge, gallery, atelier, counter, aisle, runway, grill, oven, harvest, signal, remedy, locket, depot, parlour };
