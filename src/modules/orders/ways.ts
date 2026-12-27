/** Where a service is done. "either" lets the customer choose between the shop's place and their own. */
export type ServiceAt = "shop" | "customer" | "either" | "online";
/** Where a booking is done, once it is made. */
export type DoneAt = "shop" | "customer" | "online";

/**
 * How a service is ordered. A visit has a set time, or a place in today's line. A project is a job with packages and a
 * delivery date. A shoot is a session at a set time and then a delivery. With none, only the day is agreed.
 */
export type Style = "visit" | "project" | "shoot";
export const isTimed = (style: Style | null | undefined) => style === "visit" || style === "shoot";
export const isJob = (style: Style | null | undefined) => style === "project" || style === "shoot";
/** The two sides write to each other on the order page: about a job, and about an appointment that is a call. */
export const isTalk = (o: { style: Style | null; doneAt: DoneAt | null }) => isJob(o.style) || (o.style === "visit" && o.doneAt === "online");
/** What kind of order these make together, or why they cannot be one. A null place is goods. */
export function styleOf(items: { style: Style | null; serviceAt: ServiceAt | null; quantity: number }[]): { style: Style | null; problem?: string } {
  const job = items.find((i) => isJob(i.style));
  if (job) return items.length === 1 && job.quantity === 1 ? { style: job.style } : { style: job.style, problem: "A package is ordered on its own, because it has its own details and delivery date. Take the other things out first." };
  if (!items.some((i) => i.style === "visit")) return { style: null };
  return items.some((i) => i.serviceAt === null) ? { style: "visit", problem: "An appointment and goods are two orders. Take one out, and order it afterwards." } : { style: "visit" };
}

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
export const aheadText = (n: number) => (n === 0 ? "Nobody is waiting" : n === 1 ? "1 person ahead of you" : `${n} people ahead of you`);
export const changesText = (n: number | null) => (n === null ? "As many changes as it takes" : n === 0 ? "No changes included" : n === 1 ? "1 change" : `${n} changes`);
export const daysText = (n: number) => (n === 1 ? "1 day" : `${n} days`);
export const picturesText = (n: number) => (n === 1 ? "1 finished picture" : `${n} finished pictures`);
