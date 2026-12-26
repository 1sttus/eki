/** Where a service is done. "either" lets the customer choose between the shop's place and their own. */
export type ServiceAt = "shop" | "customer" | "either" | "online";
/** Where a booking is done, once it is made. */
export type DoneAt = "shop" | "customer" | "online";

/** How the things in one cart can reach the customer together. A null is goods. The checkout page and the server both ask this. */
export function waysFor(items: (ServiceAt | null)[], shop: { pickup: boolean; rider: boolean; areas: boolean }) {
  const goods = items.includes(null), service = items.some((i) => i !== null);
  const only = (at: ServiceAt) => items.includes(at);
  const inPerson = only("shop") || only("customer") || only("either");
  return {
    goods, service,
    /** Nothing but services, so nothing is packed, sent or collected. */
    booking: service && !goods,
    /** Someone has to turn up, so there has to be a day. */
    dated: inPerson,
    pickup: goods && shop.pickup && !only("customer"),
    rider: goods && shop.rider && !inPerson,
    areas: goods && shop.areas && !only("shop"),
    shop: !goods && inPerson && !only("customer"),
    customer: !goods && inPerson && !only("shop"),
    online: !goods && service && !inPerson,
  };
}
export const hasWay = (w: ReturnType<typeof waysFor>) => w.pickup || w.rider || w.areas || w.shop || w.customer || w.online;

export const dayIn = (timezone: string, from = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(Date.now() + from * 86_400_000);
export const FURTHEST_DAY = 365;
/** Like "Saturday 9 January, 14:00". Empty when no day was asked for. */
export const bookedText = (o: { bookedFor: string | null; bookedTime: string }, locale: string) =>
  o.bookedFor ? [new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${o.bookedFor}T12:00:00Z`)), o.bookedTime].filter(Boolean).join(", ") : "";
export const doneAtName: Record<DoneAt, string> = { shop: "At the shop", customer: "At the customer's place", online: "Online" };
