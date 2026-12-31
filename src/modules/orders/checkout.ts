import { isBooked, latestJob, listOffered } from "@/modules/delivery/people";
import { createHmac, hkdfSync, randomBytes } from "node:crypto";
import { and, asc, desc, eq, getTableColumns, inArray, isNull, sql } from "drizzle-orm";
import { asCheckout, asPublic, type Tx } from "@/db/client";
import { countries, deliveryAreas, designs, discounts, notices, orderEvents, orderLines, orders, payments, products, productVariants, refundRequests, refunds, storeDomains, storeProfiles, stores, storeSettings } from "@/db/schema";
import { env } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { PROVIDER } from "@/modules/payments/gateways";
import { OutOfStock, returnStock, takeStock } from "./stock";
import { isOpen, type Method } from "./workflow";
import { lineEnds, lineNow } from "./diary";
import { isLocked, readWork } from "./jobs";
import { readDiary, readSlot } from "./schedule";
import { dayIn, FURTHEST_DAY, isJob, isTalk, isTimed, styleOf, waysFor, type DoneAt, type ServiceAt, type Style } from "./ways";

export class CheckoutProblem extends Error {}
/** A discount code that cannot be used. These are counted, so nobody can find codes by trying them all. */
export class CodeProblem extends CheckoutProblem {}
export const ONLINE_HOLD_MINUTES = 15;
export const TRANSFER_HOLD_HOURS = 24;
const MOST_LINES = 50;
const MOST_ORDERS_AN_HOUR = 20;
const WRONG_CODES_AN_HOUR = 10;

export interface Wanted { product: string; variant: string | null; quantity: number }
export interface Quote {
  lines: { productId: string; variantId: string | null; name: string; choices: string; priceMinor: number; quantity: number; serviceAt: ServiceAt | null; style: Style | null; minutes: number | null; days: number | null; revisions: number | null; photos: number | null; includes: string[]; questions: string[] }[];
  subtotalMinor: number; discountMinor: number; discountId: string | null; discountCode: string | null; deliveryMinor: number; totalMinor: number;
}

/** The shop an order is being placed in. Null once it closes. */
export async function readShop(tx: Tx) {
  const [row] = await tx
    .select({
      store: { id: stores.id, name: stores.name, layout: designs.layout, style: designs.style, currency: stores.currency, demo: stores.demo, publishedAt: stores.publishedAt, suspendedAt: stores.suspendedAt },
      profile: { phone: storeProfiles.phone, email: storeProfiles.email, address: storeProfiles.address, city: storeProfiles.city, region: storeProfiles.region, color: storeProfiles.color, returns: storeProfiles.returns, logoId: storeProfiles.logoId },
      country: getTableColumns(countries), settings: getTableColumns(storeSettings), slug: storeDomains.slug,
    })
    .from(stores)
    .innerJoin(storeProfiles, eq(storeProfiles.storeId, stores.id))
    .innerJoin(storeSettings, eq(storeSettings.storeId, stores.id))
    .innerJoin(countries, eq(countries.code, stores.country))
    .innerJoin(designs, eq(designs.key, stores.template))
    .innerJoin(storeDomains, and(eq(storeDomains.storeId, stores.id), storeDomains.isPrimary));
  return row ?? null;
}
export type Shop = NonNullable<Awaited<ReturnType<typeof readShop>>>;
export const moneyIn = (country: Shop["country"], minor: number, currency: string) => formatMoney(minor, currency, country.currencyDecimals, country.locale);

/** How a visitor can pay and receive an order. Everything here is already public. */
export const checkoutOptions = (storeId: string) =>
  asPublic(async (tx) => {
    const [s] = await tx
      .select({ pickup: storeSettings.pickup, pickupNote: storeSettings.pickupNote, rider: storeSettings.customerRider, transfer: storeSettings.payTransfer, delivery: storeSettings.payOnDelivery, online: storeSettings.payOnline, visitFeeMinor: storeSettings.visitFeeMinor, visitPlaces: storeSettings.visitPlaces, instant: storeSettings.instant })
      .from(storeSettings).where(eq(storeSettings.storeId, storeId));
    const areas = await tx.select({ id: deliveryAreas.id, name: deliveryAreas.name, feeMinor: deliveryAreas.feeMinor, note: deliveryAreas.note }).from(deliveryAreas)
      .where(eq(deliveryAreas.storeId, storeId)).orderBy(asc(deliveryAreas.sort), asc(deliveryAreas.name));
    const methods: Method[] = [...(s?.online && env.paystackKey ? (["paystack"] as const) : []), ...(s?.transfer ? (["transfer"] as const) : []), ...(s?.delivery ? (["delivery"] as const) : [])];
    const sends = Boolean(s?.pickup || s?.rider) || areas.length > 0;
    // Services need no delivery, so only goods wait for the shop to say how they travel.
    return { open: methods.length > 0, sends, methods, areas, pickup: s?.pickup ?? false, rider: s?.rider ?? false, pickupNote: s?.pickupNote ?? "", visitFeeMinor: s?.visitFeeMinor ?? null, visitPlaces: s?.visitPlaces ?? "", instant: s?.instant ?? false };
  });

/** Works out what an order costs from the shop's own records. Nothing the browser says about price is used. */
export async function priceOrder(tx: Tx, shop: { store: Pick<Shop["store"], "currency">; country: Shop["country"] }, wanted: Wanted[], area: string | null, code: string, home = false): Promise<Quote> {
  const together = new Map<string, Wanted>();
  for (const w of wanted) {
    const key = `${w.product}.${w.variant ?? ""}`;
    together.set(key, { ...w, quantity: w.quantity + (together.get(key)?.quantity ?? 0) });
  }
  const asked = [...together.values()];
  if (!asked.length) throw new CheckoutProblem("Your cart is empty.");
  if (asked.length > MOST_LINES) throw new CheckoutProblem(`An order can have up to ${MOST_LINES} different things.`);
  const found = await tx.select().from(products).where(and(inArray(products.id, asked.map((w) => w.product)), isNull(products.deletedAt), eq(products.hidden, false)));
  const variants = await tx.select().from(productVariants).where(and(inArray(productVariants.productId, asked.map((w) => w.product)), isNull(productVariants.removedAt)));
  const lines = asked.map((w) => {
    const p = found.find((x) => x.id === w.product);
    if (!p) throw new CheckoutProblem("Something in your cart is no longer sold. Take it out and try again.");
    const v = w.variant ? variants.find((x) => x.id === w.variant && x.productId === p.id) : undefined;
    if (w.variant ? !v : variants.some((x) => x.productId === p.id)) throw new CheckoutProblem(`Choose your ${p.options.join(" and ").toLowerCase() || "option"} for ${p.name} again.`);
    const stock = v ? v.stock : p.stock;
    if (w.quantity > 99) throw new CheckoutProblem(`You can order up to 99 of ${p.name}.`);
    if (stock !== null && w.quantity > stock) throw new CheckoutProblem(stock === 0 ? `${p.name} has just sold out. Take it out of your cart to go on.` : `Only ${stock} of ${p.name} left. Change the number in your cart to go on.`);
    return { productId: p.id, variantId: v?.id ?? null, name: p.name, choices: v?.choices.join(", ") ?? "", priceMinor: v?.priceMinor ?? p.priceMinor, quantity: w.quantity, serviceAt: p.serviceAt,
      style: p.style, minutes: v?.minutes ?? p.minutes, days: v?.days ?? null, revisions: v?.revisions ?? null, photos: v?.photos ?? null, includes: v?.includes ?? [], questions: p.questions };
  });
  const subtotalMinor = lines.reduce((sum, l) => sum + l.priceMinor * l.quantity, 0);

  let deliveryMinor = 0;
  if (area) {
    const [found] = await tx.select().from(deliveryAreas).where(eq(deliveryAreas.id, area));
    if (!found) throw new CheckoutProblem("Choose your delivery area again.");
    deliveryMinor = found.feeMinor;
  }
  // What coming to the customer costs, when the shop has a set price for it.
  if (home) deliveryMinor = (await tx.select({ fee: storeSettings.visitFeeMinor }).from(storeSettings))[0]?.fee ?? 0;
  let discount: typeof discounts.$inferSelect | undefined;
  const wantedCode = code.trim().toUpperCase();
  if (wantedCode) {
    [discount] = await tx.select().from(discounts).where(eq(discounts.code, wantedCode));
    const now = Date.now();
    if (!discount?.active || +discount.startsAt > now || (discount.endsAt && +discount.endsAt <= now)) throw new CodeProblem("That discount code is not valid.");
    if (discount.maxUses !== null && discount.uses >= discount.maxUses) throw new CodeProblem("That discount code has been used up.");
    if (subtotalMinor < discount.minMinor) throw new CodeProblem(`That code needs an order of ${moneyIn(shop.country, discount.minMinor, shop.store.currency)} or more.`);
  }
  const discountMinor = !discount ? 0 : discount.kind === "percent" ? Math.floor((subtotalMinor * discount.value) / 100) : Math.min(discount.value, subtotalMinor);
  return { lines, subtotalMinor, discountMinor, discountId: discount?.id ?? null, discountCode: discount?.code ?? null, deliveryMinor, totalMinor: subtotalMinor - discountMinor + deliveryMinor };
}

const openShop = async (tx: Tx) => {
  const shop = await readShop(tx);
  if (!shop?.store.publishedAt || shop.store.suspendedAt) throw new CheckoutProblem("This shop is closed at the moment.");
  return shop;
};
export const quoteOrder = (storeId: string, wanted: Wanted[], area: string | null, code: string, home = false) =>
  asCheckout(storeId, "", async (tx) => priceOrder(tx, await openShop(tx), wanted, area, code, home));

/** Tells one visitor from another without keeping their network address. */
export const visitorCode = (address: string) =>
  createHmac("sha256", Buffer.from(hkdfSync("sha256", env.twoStepSecret, "", "eki visitors", 32))).update(address).digest("base64url").slice(0, 22);

/**
 * Runs something that checks a discount code, and lets one person be wrong only so often. Each try is counted before
 * the code is looked at, so many at once cannot slip through, and taken off again unless the code was the problem.
 */
export async function withCode<T>(buyerId: string, code: string, run: () => Promise<T>): Promise<T> {
  if (!code.trim()) return run();
  const who = visitorCode(buyerId);
  const [turn] = (await asCheckout("", "", (tx) => tx.execute<{ id: string | null }>(sql`select code_turn(${who}, ${WRONG_CODES_AN_HOUR}) as id`))).rows;
  if (!turn?.id) throw new CodeProblem("Too many codes tried. Order without one, or try again in an hour.");
  let wrong = false;
  try {
    return await run();
  } catch (error) {
    wrong = error instanceof CodeProblem;
    throw error;
  } finally {
    if (!wrong) await asCheckout("", "", (tx) => tx.execute(sql`select code_was_fine(${turn.id}, ${who})`));
  }
}

export interface Placing {
  storeId: string; attempt: string; buyerId: string; wanted: Wanted[]; method: Method;
  /** Collected by the customer or, with `ownRider`, by a rider they send. */
  pickup: boolean; ownRider?: boolean; area: string | null; address: string;
  /** For a booking: where it is done. The day and time are what the customer would like. */
  doneAt?: DoneAt | null; bookedFor?: string | null; bookedTime?: string;
  /** For an appointment: the exact time, or a place in today's line. */
  startsAt?: string | null; joinLine?: boolean; comingMinutes?: number | null;
  /** For a job: the answers to the seller's questions, in their order. */
  answers?: string[];
  name: string; phone: string; email: string; note: string; code: string; expectedMinor: number; visitor: string | null;
}
export class PriceChanged extends Error { constructor(readonly quote: Quote) { super("Prices have changed since you opened this page. Check the new total, then place your order."); } }

const MOST_BOOKINGS = 5;
export const TAKEN = "That time has just been taken. Choose another.";
export const isTaken = (error: unknown) => (error as { cause?: { code?: string } }).cause?.code === "EK001";

/** Checks the time someone chose, or finds them a place in the line. What it answers goes on the order. */
async function readTime(tx: Tx, storeId: string, input: Placing, style: Style, minutes: number) {
  const diary = (await readDiary(tx, storeId))!;
  const { rules } = diary;
  const [held] = (await tx.execute<{ lines: number; bookings: number }>(sql`select * from my_visits(${storeId})`)).rows;
  if (minutes > 1440) throw new CheckoutProblem("That is more than one day's work. Take something out.");
  if (input.joinLine) {
    if (style !== "visit" || input.doneAt !== "shop") throw new CheckoutProblem("Choose a time for this.");
    if (held!.lines > 0) throw new CheckoutProblem("You are already in this shop's line. Your place is on your orders page.");
    const line = lineNow(rules, diary.entries, minutes, new Date());
    if (!line.open) throw new CheckoutProblem(`${line.why} Choose a time instead.`);
    const today = dayIn(rules.timezone);
    return { startsAt: null, lineAt: sql`now()`, minutes, travelMinutes: 0, bookedFor: today, bookedTime: "", until: lineEnds(rules, new Date()) };
  }
  if (!input.startsAt) throw new CheckoutProblem("Choose a time.");
  if (held!.bookings >= MOST_BOOKINGS) throw new CheckoutProblem(`You already have ${MOST_BOOKINGS} appointments here. Finish or cancel one first.`);
  const travelMinutes = input.doneAt === "customer" ? rules.visitTravelMinutes : 0;
  const slot = readSlot(diary, input.startsAt, { minutes, travelMinutes });
  if (!slot) throw new CheckoutProblem(TAKEN);
  return { startsAt: slot.at, lineAt: null, minutes, travelMinutes, bookedFor: slot.day, bookedTime: slot.time, until: slot.at };
}
/** Booked straight away, without waiting for the shop to agree. */
export const bookedAtOnce = (o: { style: Style | null; doneAt: DoneAt | null | undefined; line: boolean }, instant: boolean) => isTimed(o.style) && (o.doneAt === "shop" || o.doneAt === "online") && (o.line || instant);

/** Records an order and takes its goods out of stock, all or nothing. Asking twice with one attempt gives the same order. */
export async function placeOrder(input: Placing): Promise<{ key: string; again: boolean; reference: string | null }> {
  const earlier = () => asCheckout(input.storeId, "", async (tx) => (await tx.execute<{ key: string | null }>(sql`select order_by_attempt(${input.storeId}, ${input.attempt}) as key`)).rows[0]?.key);
  const before = await earlier();
  if (before) return { key: before, again: true, reference: null };
  const key = randomBytes(24).toString("base64url");
  const id = crypto.randomUUID();
  try {
    return await asCheckout(input.storeId, key, async (tx) => {
      const shop = await openShop(tx);
      const { settings: s, store, country } = shop;
      if (!{ paystack: s.payOnline && Boolean(env.paystackKey), transfer: s.payTransfer, delivery: s.payOnDelivery, cash: false, card: false }[input.method]) throw new CheckoutProblem("Choose another way to pay.");
      if (input.visitor) {
        const [recent] = (await tx.execute<{ n: number }>(sql`select recent_orders_from(${store.id}, ${input.visitor}) as n`)).rows;
        if (recent!.n >= MOST_ORDERS_AN_HOUR) throw new CheckoutProblem("Too many orders from this connection. Try again in an hour, or message the shop.");
      }
      const area = input.pickup || input.doneAt ? null : input.area;
      const quote = await priceOrder(tx, shop, input.wanted, area, input.code, input.doneAt === "customer");
      const { style, problem } = styleOf(quote.lines);
      if (problem) throw new CheckoutProblem(problem);
      const ways = waysFor(quote.lines.map((l) => l.serviceAt), { pickup: s.pickup, rider: s.customerRider, areas: true });
      if (!(input.doneAt ? ways[input.doneAt] : input.pickup ? (input.ownRider ? ways.rider : ways.pickup) : ways.areas && area)) throw new CheckoutProblem(ways.booking ? "Choose where you would like it done." : "Choose how you want to get your order.");
      if (input.doneAt === "customer" && input.address.trim().length < 5) throw new CheckoutProblem("Enter the address to come to.");
      const time = isTimed(style) ? await readTime(tx, store.id, input, style!, quote.lines.reduce((sum, l) => sum + (l.minutes ?? 0) * l.quantity, 0)) : null;
      const bookedFor = time?.bookedFor ?? ((ways.service && style !== "project" && input.bookedFor) || null);
      const brief = isJob(style) ? quote.lines[0]!.questions.map((q, i) => ({ q, a: input.answers?.[i]?.trim() ?? "" })) : [];
      if (brief.some((b) => !b.a)) throw new CheckoutProblem("Answer each question, so the work can start.");
      if (ways.dated && style !== "project" && !bookedFor) throw new CheckoutProblem("Choose the day you would like.");
      if (bookedFor && (bookedFor < dayIn(country.timezone) || bookedFor > dayIn(country.timezone, FURTHEST_DAY))) throw new CheckoutProblem("Choose a day from today, up to a year ahead.");
      if (quote.totalMinor !== input.expectedMinor) throw new PriceChanged(quote);
      const [place] = area ? await tx.select({ name: deliveryAreas.name }).from(deliveryAreas).where(eq(deliveryAreas.id, area)) : [];
      const free = quote.totalMinor === 0;
      const online = input.method === "paystack" && !free;
      const { lines, ...amounts } = quote;
      const atOnce = !online && bookedAtOnce({ style, doneAt: input.doneAt, line: Boolean(time?.lineAt) }, s.instant);
      const job = isJob(style) ? { days: lines[0]!.days, revisions: lines[0]!.revisions, photos: lines[0]!.photos } : {};
      const holdUntil = time?.lineAt && !online ? time.until : free || input.method === "delivery" ? null : online ? sql`now() + make_interval(mins => ${ONLINE_HOLD_MINUTES})` : time ? sql`least(now() + make_interval(hours => ${TRANSFER_HOLD_HOURS}), ${time.until.toISOString()}::timestamptz)` : sql`now() + make_interval(hours => ${TRANSFER_HOLD_HOURS})`;
      const [order] = await tx.insert(orders).values({
        id, storeId: store.id, key, attempt: input.attempt, status: online ? "waiting" : atOnce ? "accepted" : "new", payment: free ? "paid" : "unpaid", method: input.method,
        name: input.name, phone: input.phone, email: input.email, pickup: input.doneAt ? input.doneAt !== "customer" : input.pickup, area: place?.name ?? "", address: input.pickup || input.doneAt === "shop" || input.doneAt === "online" ? "" : input.address, note: input.note,
        currency: store.currency, ...amounts, holdUntil: holdUntil as never, paidAt: free ? (sql`now()` as never) : null, visitor: input.visitor,
        buyerId: input.buyerId, doneAt: input.doneAt ?? null, bookedFor, bookedTime: time ? time.bookedTime : bookedFor ? (input.bookedTime ?? "") : "", style, ...(time ? { startsAt: time.startsAt, lineAt: time.lineAt as never, minutes: time.minutes, travelMinutes: time.travelMinutes, comingMinutes: input.doneAt === "shop" ? (input.comingMinutes ?? null) : null } : {}), brief, ...job, riderBy: input.doneAt ? null : !input.pickup ? "shop" : input.ownRider ? "customer" : null,
      }).returning({ number: orders.number });
      await tx.insert(orderLines).values(lines.map((l) => ({ ...l, storeId: store.id, orderId: id })));
      await takeStock(tx, store.id, id, lines);
      if (quote.discountId) {
        const used = await tx.update(discounts).set({ uses: sql`${discounts.uses} + 1` })
          .where(and(eq(discounts.id, quote.discountId), sql`(${discounts.maxUses} is null or ${discounts.uses} < ${discounts.maxUses})`));
        if (!used.rowCount) throw new CheckoutProblem("That discount code has been used up.");
      }
      await tx.insert(orderEvents).values({ storeId: store.id, orderId: id, what: "placed" });
      if (atOnce) await tx.insert(orderEvents).values({ storeId: store.id, orderId: id, what: "accepted" });
      const reference = online ? `eki-${id}` : null;
      if (reference) await tx.insert(payments).values({ id: crypto.randomUUID(), storeId: store.id, orderId: id, provider: PROVIDER, reference, amountMinor: quote.totalMinor, currency: store.currency });
      else await tx.insert(notices).values({ storeId: store.id, kind: "order", text: time?.lineAt ? `${input.name} joined your line` : `${isJob(style) ? "Job" : ways.booking ? "Booking" : "Order"} ${order!.number} from ${input.name}, ${moneyIn(country, quote.totalMinor, store.currency)}`, orderId: id });
      return { key, again: false, reference };
    }, input.buyerId);
  } catch (error) {
    if (isTaken(error)) throw new CheckoutProblem(TAKEN);
    if (error instanceof OutOfStock) throw new CheckoutProblem(`${error.message} Someone else may have just bought it.`);
    // Two taps at the same moment. The database keeps the first.
    if ((error as { cause?: { constraint?: string } }).cause?.constraint === "orders_store_id_attempt_key") {
      const first = await earlier();
      if (first) return { key: first, again: true, reference: null };
    }
    throw error;
  }
}

export const shopOfOrder = async (key: string) =>
  (await asCheckout("", "", (tx) => tx.execute<{ id: string | null }>(sql`select order_shop(${key}) as id`))).rows[0]?.id ?? null;

const isLive = (o: typeof orders.$inferSelect) => !o.finishedAt && ["new", "accepted", "preparing"].includes(o.status);
/** One order as its customer sees it, found by the key in their link. */
export const orderForCustomer = (storeId: string, key: string) =>
  asCheckout(storeId, key, async (tx) => {
    const [order] = await tx.select().from(orders);
    const shop = order && (await readShop(tx));
    if (!order || !shop) return null;
    return {
      order, shop,
      lines: await tx.select().from(orderLines),
      events: await tx.select({ id: orderEvents.id, at: orderEvents.at, what: orderEvents.what }).from(orderEvents).orderBy(asc(orderEvents.id)),
      payment: (await tx.select().from(payments).orderBy(desc(payments.createdAt)).limit(1))[0] ?? null,
      refunds: await tx.select({ amountMinor: refunds.amountMinor, status: refunds.status }).from(refunds),
      requests: await tx.select().from(refundRequests).orderBy(desc(refundRequests.askedAt)),
      /** Who can bring it, when the customer books that. A practice shop is not offered real people. */
      delivery: order.riderBy === "customer" && !shop.store.demo ? { job: await latestJob(tx, order.id), people: isOpen(order.status) ? await listOffered(tx, shop.profile.region) : [] } : null,
      work: isTalk(order) ? await readWork(tx, order.id, isLocked(order)) : [],
      /** The line it is in, or the day it is booked for. */
      diary: order.style === "visit" && isLive(order) ? await readDiary(tx, storeId, key, true) : null,
    };
  });

/** Puts an unpaid order's goods back on the shelf. Used when its time runs out, and when a customer changes their mind. */
export async function release(tx: Tx, order: typeof orders.$inferSelect, status: "expired" | "cancelled", reason = "", { restock = true, actorId = null, declined = false }: { restock?: boolean; actorId?: string | null; declined?: boolean } = {}) {
  if (order.holding && restock) await returnStock(tx, order.storeId, order.id, await tx.select().from(orderLines).where(eq(orderLines.orderId, order.id)), actorId);
  if (order.discountId) await tx.update(discounts).set({ uses: sql`greatest(${discounts.uses} - 1, 0)` }).where(eq(discounts.id, order.discountId));
  await tx.update(orders).set({ status, holding: false, holdUntil: null, closedAt: sql`now()`, cancelReason: reason, ...(declined ? { declined } : {}) }).where(eq(orders.id, order.id));
  await tx.insert(orderEvents).values({ storeId: order.storeId, orderId: order.id, what: declined ? "declined" : status, note: reason, actorId });
}

export const expireOrder = (storeId: string, key: string) =>
  asCheckout(storeId, key, async (tx) => {
    const [order] = await tx.select().from(orders).for("update");
    if (order?.holdUntil && +order.holdUntil < Date.now() && order.payment === "unpaid" && ["waiting", "new", "accepted"].includes(order.status)) {
      if (order.lineAt && order.status !== "waiting") await release(tx, order, "cancelled", "The shop closed for the day before your turn came.");
      else await release(tx, order, "expired");
      return true;
    }
    return false;
  });

/** An unpaid order can be called off until work on it starts. An appointment, until the person is served. */
export const mayCancel = (o: typeof orders.$inferSelect) => o.payment === "unpaid" && (o.status === "waiting" || o.status === "new" || (o.status === "accepted" && isTimed(o.style)));
/** An appointment that has not begun can move to another free time. */
export const mayMove = (o: typeof orders.$inferSelect) => Boolean(o.startsAt) && !o.startedAt && !o.finishedAt && (o.status === "new" || o.status === "accepted");

/** Moves an appointment. The caller holds the lock on the order. */
export async function moveTime(tx: Tx, order: typeof orders.$inferSelect, startsAt: string, by: { actorId: string | null; agreed: boolean }) {
  if (!mayMove(order)) throw new CheckoutProblem("This appointment can no longer be moved.");
  const diary = (await readDiary(tx, order.storeId, order.key))!;
  const slot = readSlot(diary, startsAt, { minutes: order.minutes!, travelMinutes: order.travelMinutes });
  if (!slot) throw new CheckoutProblem(TAKEN);
  await tx.update(orders).set({ startsAt: slot.at, bookedFor: slot.day, bookedTime: slot.time, arrivedAt: null, status: by.agreed ? "accepted" : "new" }).where(eq(orders.id, order.id));
  await tx.insert(orderEvents).values({ storeId: order.storeId, orderId: order.id, what: "moved", actorId: by.actorId });
  return slot;
}
export async function moveByCustomer(storeId: string, key: string, startsAt: string) {
  try {
    await asCheckout(storeId, key, async (tx) => {
      const [order] = await tx.select().from(orders).for("update");
      if (!order) throw new CheckoutProblem("That order could not be found.");
      if (order.startsAt && +order.startsAt < Date.now()) throw new CheckoutProblem("Its time has passed. Message the shop.");
      const [s] = await tx.select({ instant: storeSettings.instant }).from(storeSettings);
      const slot = await moveTime(tx, order, startsAt, { actorId: null, agreed: bookedAtOnce({ style: order.style, doneAt: order.doneAt, line: false }, s!.instant) });
      await tx.insert(notices).values({ storeId, kind: "order", text: `${order.name} moved booking ${order.number} to ${slot.day}, ${slot.time}`, orderId: order.id });
    });
  } catch (error) {
    if (isTaken(error)) throw new CheckoutProblem(TAKEN);
    throw error;
  }
}
/** The customer has reached the shop. */
export const arrive = (storeId: string, key: string) =>
  asCheckout(storeId, key, async (tx) => {
    const [order] = await tx.select().from(orders).for("update");
    if (!order || order.style !== "visit" || order.doneAt !== "shop" || order.status !== "accepted" || order.arrivedAt) return false;
    await tx.update(orders).set({ arrivedAt: sql`now()` as never }).where(eq(orders.id, order.id));
    await tx.insert(notices).values({ storeId, kind: "order", text: `${order.name} is here`, orderId: order.id });
    return true;
  });

export const cancelByCustomer = (storeId: string, key: string) =>
  asCheckout(storeId, key, async (tx) => {
    const [order] = await tx.select().from(orders).for("update");
    if (!order || !mayCancel(order)) return false;
    await release(tx, order, "cancelled", "Cancelled by the customer");
    if (order.status !== "waiting") await tx.insert(notices).values({ storeId, kind: "order", text: order.lineAt ? `${order.name} left your line` : `${order.name} cancelled ${order.doneAt ? "booking" : "order"} ${order.number}`, orderId: order.id });
    return true;
  });

/** The customer is sending their own rider, and tells the shop who to hand the order to. */
export const nameRider = (storeId: string, key: string, name: string, phone: string) =>
  asCheckout(storeId, key, async (tx) => {
    const [order] = await tx.select().from(orders).for("update");
    if (order?.riderBy !== "customer" || !["new", "accepted", "preparing", "ready"].includes(order.status) || (await isBooked(tx, order.id))) return false;
    await tx.update(orders).set({ riderName: name, riderPhone: phone }).where(eq(orders.id, order.id));
    await tx.insert(notices).values({ storeId, kind: "order", text: `${name} is the rider for order ${order.number}`, orderId: order.id });
    return true;
  });

/** The customer says a transfer is on its way. The goods stay held until the shop has looked. */
export const claimTransfer = (storeId: string, key: string) =>
  asCheckout(storeId, key, async (tx) => {
    const [order] = await tx.select().from(orders).for("update");
    if (!order || order.method !== "transfer" || order.payment !== "unpaid" || !["new", "accepted", "preparing", "ready"].includes(order.status)) return false;
    await tx.update(orders).set({ payment: "claimed", holdUntil: null }).where(eq(orders.id, order.id));
    await tx.insert(orderEvents).values({ storeId, orderId: order.id, what: "claimed" });
    await tx.insert(notices).values({ storeId, kind: "payment", text: `${order.name} says they have paid for order ${order.number}. Check your bank, then confirm it.`, orderId: order.id });
    return true;
  });

const MOST_REQUESTS = 3;
/** Whether the customer may ask for their money back. The shop decides, so this only stops asking twice or for nothing. */
export const mayAskRefund = (o: typeof orders.$inferSelect, requests: { status: string }[]) =>
  o.source === "online" && o.payment === "paid" && o.refundedMinor < o.totalMinor && requests.length < MOST_REQUESTS && !requests.some((r) => r.status === "open");

export const askRefund = (storeId: string, key: string, reason: string) =>
  asCheckout(storeId, key, async (tx) => {
    const [order] = await tx.select().from(orders).for("update");
    if (!order || !mayAskRefund(order, await tx.select({ status: refundRequests.status }).from(refundRequests))) return false;
    await tx.insert(refundRequests).values({ storeId, orderId: order.id, reason });
    await tx.insert(orderEvents).values({ storeId, orderId: order.id, what: "refund_asked" });
    await tx.insert(notices).values({ storeId, kind: "problem", text: `${order.name} asks for a refund for order ${order.number}`, orderId: order.id });
    return true;
  });
