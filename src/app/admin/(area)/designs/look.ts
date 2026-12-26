import type { Design } from "@/modules/storefront/catalogue";

/** The address that shows a design with sample goods for the first kind of shop it suits. */
export const lookOf = (d: Pick<Design, "layout" | "style" | "trades">) => `/look?${new URLSearchParams({ layout: d.layout, trade: d.trades[0] ?? "general", ...d.style })}`;
