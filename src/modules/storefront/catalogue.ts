/** The layouts that exist in code. What èki offers sellers, and under which name, is in the `designs` table: the vault. */
export const layouts = {
  market: "Market", runway: "Runway", grill: "Grill", oven: "Oven", harvest: "Harvest", signal: "Signal", remedy: "Remedy", locket: "Locket",
  depot: "Depot", glow: "Glow", lounge: "Lounge", parlour: "Parlour", gallery: "Gallery", atelier: "Atelier", counter: "Counter", aisle: "Aisle",
} as const;
export type LayoutKey = keyof typeof layouts;
export const isLayout = (key: string): key is LayoutKey => Object.hasOwn(layouts, key);

/** Pairs of typefaces a design can use instead of its layout's own: headings, then text. */
export const letters = {
  clean: { name: "Clean", display: "Plus Jakarta Sans Variable", text: "Plus Jakarta Sans Variable" },
  friendly: { name: "Friendly", display: "Gabarito Variable", text: "Familjen Grotesk Variable" },
  bold: { name: "Bold", display: "Bricolage Grotesque Variable", text: "Host Grotesk Variable" },
  sharp: { name: "Sharp", display: "Schibsted Grotesk Variable", text: "Host Grotesk Variable" },
  dressy: { name: "Dressy", display: "Libre Caslon Condensed Variable", text: "Familjen Grotesk Variable" },
  bookish: { name: "Bookish", display: "Source Serif 4 Variable", text: "Instrument Sans Variable" },
} as const;
export const corners = { square: { name: "Square", radius: "0px" }, soft: { name: "Soft", radius: "0.75rem" }, round: { name: "Round", radius: "1.5rem" } } as const;
/** What a design changes about its layout. Anything left out stays as the layout has it. */
export interface Style { page?: string; letters?: keyof typeof letters; corners?: keyof typeof corners }

export function readStyle(value: unknown): Style {
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const style: Style = {};
  if (typeof v.page === "string" && /^#[0-9a-f]{6}$/i.test(v.page)) style.page = v.page.toUpperCase();
  if (typeof v.letters === "string" && Object.hasOwn(letters, v.letters)) style.letters = v.letters as Style["letters"];
  if (typeof v.corners === "string" && Object.hasOwn(corners, v.corners)) style.corners = v.corners as Style["corners"];
  return style;
}

/** A design as sellers see it in the vault. */
export interface Design { key: string; layout: LayoutKey; name: string; about: string; trades: string[]; fresh: boolean; style: Style }
export const suits = (design: Pick<Design, "trades">, category: string) => design.trades.includes(category);
/** Those made for this trade come first, after the one every shop starts with. */
export const inOrder = <D extends Pick<Design, "trades" | "key">>(designs: D[], category: string) =>
  [...designs].sort((a, b) => Number(b.key === START) - Number(a.key === START) || Number(suits(b, category)) - Number(suits(a, category)));
/** What every new shop opens in. */
export const START = "market";
