import beauty1 from "./samples/glow-1.webp"; import beauty2 from "./samples/glow-2.webp"; import beauty3 from "./samples/glow-3.webp"; import beauty4 from "./samples/glow-4.webp";
import home1 from "./samples/lounge-1.webp"; import home2 from "./samples/lounge-2.webp"; import home3 from "./samples/lounge-3.webp"; import home4 from "./samples/lounge-4.webp";
import craft1 from "./samples/gallery-1.webp"; import craft2 from "./samples/gallery-2.webp"; import craft3 from "./samples/gallery-3.webp"; import craft4 from "./samples/gallery-4.webp";
import type { StaticImageData } from "next/image";
import type { Product } from "./parts";

type Row = [StaticImageData, name: string, section: string, price: number, was: number | null, text: string];
const beauty: Row[] = [
  [beauty1, "Barrier cream", "Face", 14500, 18000, "A rich cream for dry, tight skin. A little goes a long way, so one jar lasts about two months."],
  [beauty2, "Honey serum", "Face", 12000, null, "Three drops in the morning, before your cream. Light, and never sticky."],
  [beauty3, "Day shield", "Body", 11000, null, "Daily sun care that leaves no white cast."],
  [beauty4, "Shea bar, pack of two", "Body", 4500, 6000, "Raw shea and green clay, cut by hand."],
];
const home: Row[] = [
  [home1, "Lagos lounge chair", "Seating", 185000, null, "A deep seat, bent ash arms and covers you can take off and wash."],
  [home2, "Three-leg stool", "Seating", 38000, 45000, "Solid oak. Works as a seat or a side table."],
  [home3, "Dusk lamp", "Lighting and tables", 52000, null, "A warm shade on a steel stem. Bulb included."],
  [home4, "Pedestal table", "Lighting and tables", 140000, null, "Dark walnut, one leg, room for four."],
];
const craft: Row[] = [
  [craft1, "Bend", "Sculpture", 140000, null, "Hand-built stoneware, left unglazed."],
  [craft2, "Charcoal cylinder", "Vessels", 64000, null, "Black clay, scored by hand and fired once."],
  [craft3, "Ribbed vase", "Vessels", 78000, 90000, "Thrown on the wheel, then carved while the clay was soft."],
  [craft4, "Speckled bowl", "Vessels", 42000, null, "Fits in two hands. Safe for food."],
];
const sets: Record<string, Row[]> = { beauty, home, crafts: craft };

/** Goods that fill a shop's preview before it has products of its own. Never sent to visitors. */
export const samplesFor = (category: string, currency: string, decimals: number): Product[] =>
  (sets[category] ?? [...home.slice(0, 2), ...beauty.slice(0, 2), ...craft.slice(2)]).map(([image, name, section, price, was, description], i) => ({
    id: `5a3b1e0${i}-0000-4000-8000-000000000000`, name, section, description, currency, stock: null, featured: false, imageId: image.src, tags: [], options: [], variants: [],
    priceMinor: price * 10 ** decimals, wasPriceMinor: was && was * 10 ** decimals, createdAt: new Date(2026, 0, 20 - i),
  }));
