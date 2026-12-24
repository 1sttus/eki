import type { StaticImageData } from "next/image";
import aisle from "./previews/aisle.webp";
import atelier from "./previews/atelier.webp";
import counter from "./previews/counter.webp";
import gallery from "./previews/gallery.webp";
import glow from "./previews/glow.webp";
import lounge from "./previews/lounge.webp";
import type { TemplateKey } from "./catalogue";

/** Pictures of the real designs, filled with sample goods. */
export const previews: Record<TemplateKey, StaticImageData> = { glow, lounge, gallery, atelier, counter, aisle };
