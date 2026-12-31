import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { asAdmin, asCheckout, asPerson, asStore, type Tx } from "@/db/client";
import { auditLog, couriers, deliveryJobs, orders, users } from "@/db/schema";
import { env } from "@/lib/env";
import { appUrl } from "@/lib/shop-url";
import { deliverMail, queueMail } from "@/modules/mail/outbox";
import { formatMoney } from "@/lib/money";
import { isActive, type JobStatus } from "./words";

/** Something the person can put right. */
export class DeliveryProblem extends Error {}
const told = async <T>(work: Promise<T>) => work.catch((error: { cause?: { code?: string; message?: string; constraint?: string } }) => {
  if (error.cause?.code === "EK002") throw new DeliveryProblem(`${error.cause.message}.`);
  if (error.cause?.constraint === "delivery_jobs_one_open") throw new DeliveryProblem("Someone has already been asked to deliver this order.");
  // The person stopped taking work after the list was shown.
  if (error.cause?.code === "42501" && /row-level security/.test(error.cause.message ?? "")) throw new DeliveryProblem("That person is not taking deliveries now. Choose someone else.");
  throw error;
});

// The person who delivers

export const readCourier = (personId: string) => asPerson(personId, async (tx) => (await tx.select().from(couriers).where(eq(couriers.userId, personId)))[0] ?? null);
export type Details = Pick<typeof couriers.$inferInsert, "name" | "phone" | "vehicle" | "plate" | "region" | "areas" | "about">;
/** The database lets a person name only these columns, so the insert is written out. */
export const saveCourier = (personId: string, details: Details) =>
  asPerson(personId, (tx) => tx.execute(sql`insert into couriers (user_id, name, phone, vehicle, plate, region, areas, about)
    values (${personId}::uuid, ${details.name}, ${details.phone}, ${details.vehicle}, ${details.plate ?? ""}, ${details.region}, ${details.areas}, ${details.about ?? ""})
    on conflict (user_id) do update set name = excluded.name, phone = excluded.phone, vehicle = excluded.vehicle, plate = excluded.plate, region = excluded.region, areas = excluded.areas, about = excluded.about`));
export const setAvailable = (personId: string, available: boolean) => asPerson(personId, (tx) => tx.update(couriers).set({ available }).where(eq(couriers.userId, personId)));

interface Row extends Record<string, unknown> {
  id: string; status: JobStatus; asked_by: "shop" | "customer"; fee_minor: string; currency: string; note: string; number: number; items: string | null; shop: string; shop_phone: string; collect_from: string;
  collect_note: string; going_to: string; customer: string; customer_phone: string; order_status: string; paid: boolean; to_pay_minor: string; method: string; asked_at: string | Date; decimals: number; locale: string; timezone: string;
}
/** The database decides what may be seen of each job, and when. */
export const listJobs = (personId: string) =>
  asPerson(personId, async (tx) =>
    (await tx.execute<Row>(sql`select j.*, n.currency_decimals as decimals, n.locale, n.timezone from courier_jobs() j join countries n on n.code = j.country order by j.asked_at desc`)).rows.map((r) => ({
      id: r.id, status: r.status, askedBy: r.asked_by, note: r.note, number: r.number, items: r.items ?? "", shop: r.shop, shopPhone: r.shop_phone, from: r.collect_from, fromNote: r.collect_note, to: r.going_to,
      customer: r.customer, customerPhone: r.customer_phone, ready: r.order_status === "ready" || r.order_status === "sent", paid: r.paid, method: r.method,
      fee: formatMoney(Number(r.fee_minor), r.currency, r.decimals, r.locale), toPay: formatMoney(Number(r.to_pay_minor), r.currency, r.decimals, r.locale),
      when: new Intl.DateTimeFormat(r.locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: r.timezone }).format(new Date(r.asked_at)),
    })));
export type Job = Awaited<ReturnType<typeof listJobs>>[number];

export type Step = "accept" | "decline" | "collect" | "deliver";
export const stepJob = (personId: string, job: string, step: Step) =>
  asPerson(personId, async (tx) => (await tx.execute<{ said: string }>(sql`select courier_step(${job}::uuid, ${step}) as said`)).rows[0]!.said);

// Whoever books them

/** Approved people taking work, those near the shop first. Their phone numbers come only once they accept. */
export const listOffered = (tx: Tx, near: string) =>
  tx.select({ id: couriers.id, name: couriers.name, vehicle: couriers.vehicle, region: couriers.region, areas: couriers.areas, about: couriers.about }).from(couriers)
    .where(and(eq(couriers.status, "approved"), couriers.available))
    .orderBy(sql`case when ${near} <> '' and (${couriers.region} ilike '%' || ${near} || '%' or ${near} ilike '%' || ${couriers.region} || '%') then 0 else 1 end`, couriers.name).limit(50);
export type Offered = Awaited<ReturnType<typeof listOffered>>[number];

/** The newest request for an order. */
export const latestJob = async (tx: Tx, orderId: string) => (await tx.select().from(deliveryJobs).where(eq(deliveryJobs.orderId, orderId)).orderBy(desc(deliveryJobs.askedAt)).limit(1))[0] ?? null;

type Booking = { courier: string; feeMinor: number; note: string; dropoff?: string };
const book = async (tx: Tx, storeId: string, orderId: string, by: "shop" | "customer", b: Booking) =>
  (await tx.execute<{ id: string }>(sql`insert into delivery_jobs (store_id, order_id, courier_id, asked_by, fee_minor, note, dropoff)
    values (${storeId}::uuid, ${orderId}::uuid, ${b.courier}::uuid, ${by}, ${b.feeMinor}, ${b.note}, ${b.dropoff ?? ""}) returning id`)).rows[0]!.id;
/** Takes back a request nobody has collected yet. Their name comes off the order. */
async function takeBack(tx: Tx, orderId: string, by: "shop" | "customer") {
  const gone = await tx.update(deliveryJobs).set({ status: "withdrawn", closedAt: sql`now()` as never }).where(and(eq(deliveryJobs.orderId, orderId), eq(deliveryJobs.askedBy, by), inArray(deliveryJobs.status, ["asked", "accepted"]))).returning({ id: deliveryJobs.id });
  if (!gone.length) throw new DeliveryProblem("This delivery has already moved on. Refresh the page.");
  await tx.update(orders).set({ riderName: "", riderPhone: "" }).where(eq(orders.id, orderId));
}

export const shopBooks = (storeId: string, orderId: string, b: Booking) => told(asStore(storeId, async (tx) => {
  const [order] = await tx.select({ number: orders.number }).from(orders).where(eq(orders.id, orderId)).for("update");
  if (!order) throw new DeliveryProblem("That order could not be found.");
  const job = await book(tx, storeId, orderId, "shop", b);
  await tx.update(orders).set({ riderName: "", riderPhone: "" }).where(eq(orders.id, orderId));
  return { job, number: order.number };
}));
export const shopTakesBack = (storeId: string, orderId: string) => asStore(storeId, async (tx) => { await tx.select({ id: orders.id }).from(orders).where(eq(orders.id, orderId)).for("update"); await takeBack(tx, orderId, "shop"); });

export const customerBooks = (storeId: string, key: string, b: Booking) => told(asCheckout(storeId, key, async (tx) => {
  const [order] = await tx.select({ id: orders.id, number: orders.number }).from(orders).for("update");
  if (!order) throw new DeliveryProblem("That order could not be found.");
  const job = await book(tx, storeId, order.id, "customer", b);
  await tx.update(orders).set({ riderName: "", riderPhone: "" }).where(eq(orders.id, order.id));
  return { job, orderId: order.id, number: order.number };
}));
export const customerTakesBack = (storeId: string, key: string) => asCheckout(storeId, key, async (tx) => {
  const [order] = await tx.select({ id: orders.id }).from(orders).for("update");
  if (!order) throw new DeliveryProblem("That order could not be found.");
  await takeBack(tx, order.id, "customer");
});
/** Someone else is named by hand while a request is open, so the request ends. */
export const isBooked = async (tx: Tx, orderId: string) => { const job = await latestJob(tx, orderId); return Boolean(job && isActive(job.status)); };

export async function tellCourier(storeId: string, orderId: string, job: string) {
  if (!env.resendKey) return;
  try {
    const [to] = await asCheckout(storeId, "", async (tx) => (await tx.execute<{ email: string; name: string }>(sql`select * from job_contact(${storeId}::uuid, ${job}::uuid)`)).rows);
    if (to) await deliverMail(await queueMail([{ storeId, orderId, once: `job:${job}`, to: to.email, subject: "Someone would like you to deliver an order", lines: [`Hello ${to.name},`, "You have a new delivery request on èki. Open it to see where it is going and what it pays, then say yes or no."], link: { text: "See the request", url: appUrl("/deliver") } }]));
  } catch (error) {
    // The request itself is made. An email must not undo it.
    console.error("Could not send the delivery email:", error);
  }
}

// Administration. Call requireAdmin() first.

export const findCouriers = (waiting: boolean) =>
  asAdmin((tx) => tx.select({ courier: couriers, email: users.email, done: sql<number>`(select count(*)::int from delivery_jobs j where j.courier_id = ${couriers.id} and j.status = 'delivered')` }).from(couriers).innerJoin(users, eq(users.id, couriers.userId))
    .where(waiting ? eq(couriers.status, "waiting") : undefined).orderBy(waiting ? couriers.askedAt : desc(couriers.askedAt)).limit(100));
export const countWaiting = () => asAdmin(async (tx) => (await tx.select({ n: sql<number>`count(*)::int` }).from(couriers).where(eq(couriers.status, "waiting")))[0]!.n);
export const decide = (admin: string, id: string, status: "approved" | "refused", reason: string) =>
  asAdmin(async (tx) => {
    const [person] = await tx.update(couriers).set({ status, reason, decidedAt: sql`now()` as never }).where(eq(couriers.id, id)).returning({ name: couriers.name });
    if (person) await tx.insert(auditLog).values({ actorId: admin, actorKind: "admin", action: `courier.${status}`, details: { name: person.name, reason } });
    return Boolean(person);
  });
