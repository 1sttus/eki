// What a shop can be for. The lists only save typing: any other words become the shop's own category.
import type { Style } from "@/modules/orders/ways";
import { styleFor } from "./styles";

export type Sells = "goods" | "service";
/** One thing to pick. `kind` or `category` say where it is filed; with neither, the name is a category of its own. */
export interface Trade { name: string; kind?: string; category?: string; words: string[]; style: Style | "" }
/** "day" is a service where only the day is agreed. */
export type ShopStyle = Style | "day";

const goods = ["Pet supplies", "Building materials", "Car parts", "Cars", "Motorcycles and bicycles", "Farm produce", "Livestock and feed", "Plants and seeds", "Musical instruments", "Office supplies", "Party supplies",
  "Wedding items", "Religious items", "Second-hand goods", "Wholesale goods", "Digital downloads", "Games and consoles", "Medical equipment", "Machinery", "Safety equipment", "Souvenirs", "Uniforms and workwear", "Packaging", "Cameras"];
const services: Record<ShopStyle, string[]> = {
  visit: ["Massage", "Physiotherapy", "Counselling and therapy", "Tutoring", "Music lessons", "Language lessons", "Driving lessons", "Life coaching", "Career advice", "Business consulting", "Legal advice", "Tax and accounting",
    "Immigration advice", "Medical consultations", "Nutrition advice", "Dental care", "Eye tests", "Tattoos and piercing", "Pet grooming", "Vet care", "Car wash", "Personal styling"],
  project: ["Software development", "Translation", "Social media management", "Digital marketing", "Voice-over", "Music production", "Data entry", "Virtual assistance", "Interior design", "Architecture and drawings", "CV writing",
    "Illustration", "3D modelling", "Bookkeeping", "Research", "Podcast editing"],
  shoot: ["Videography", "Drone filming"],
  day: ["Car repairs", "Phone and laptop repairs", "Gardening", "Pest control", "Event planning", "DJ and MC", "Childcare", "Care for older people", "Security", "Painting and decorating", "Solar installation", "Car hire",
    "Venue hire", "Equipment hire", "Tour guides", "Errands", "Shoe repairs", "Printing", "Funeral services"],
};
const own = (names: string[], style: Style | "" = ""): Trade[] => names.map((name) => ({ name, words: [], style }));

export interface Known { categories: { key: string; name: string }[]; kinds: { key: string; name: string; department: string; words: string[] }[] }
export const tradesFor = (known: Known, sells: Sells): Trade[] => {
  const kinds = known.kinds.filter((k) => (k.department === "services") === (sells === "service")).map((k): Trade => ({ name: k.name, kind: k.key, category: k.department, words: k.words, style: styleFor(k.key) }));
  return sells === "service" ? [...kinds, ...(Object.keys(services) as ShopStyle[]).flatMap((s) => own(services[s], s === "day" ? "" : s))]
    : [...known.categories.filter((c) => !["services", "other"].includes(c.key)).map((c): Trade => ({ name: c.name, category: c.key, words: [], style: "" })), ...kinds, ...own(goods)];
};

/** Letters and numbers only, so that "Make up artist" is "Make-up artists". */
const plain = (text: string) => text.normalize("NFKD").toLowerCase().replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/make up/g, "makeup").replace(/s$/, "");
/** What someone's words already are on èki, if anything. Its name first, then a word that gives it away. */
export function sameTrade(trades: Trade[], text: string): Trade | undefined {
  const said = plain(text);
  return said ? trades.find((t) => plain(t.name) === said) ?? trades.find((t) => t.words.some((w) => plain(w) === said)) : undefined;
}
/** What to offer while someone types. */
export function nearTrades(trades: Trade[], text: string, most = 6): Trade[] {
  const said = plain(text);
  if (said.length < 2) return [];
  const score = (t: Trade) => { const name = plain(t.name); return name.startsWith(said) ? 0 : name.includes(` ${said}`) ? 1 : t.words.some((w) => plain(w).startsWith(said)) ? 2 : 9; };
  return trades.map((t) => [score(t), t] as const).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0]).slice(0, most).map(([, t]) => t);
}
