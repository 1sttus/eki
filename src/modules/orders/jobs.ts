// A job after it is ordered: what the two sides say, the work that is delivered, and changes that are asked for.
import { and, asc, count, eq, inArray, isNull, sql } from "drizzle-orm";
import { asCheckout, asStore, type Tx } from "@/db/client";
import { notices, orderEvents, orderFiles, orderMessages, orders } from "@/db/schema";
import { record, StoreProblem } from "@/modules/stores/service";
import { CheckoutProblem } from "./checkout";
import { imageResponse } from "@/modules/media/images";
import { marked, type readFile } from "./files";
import { isJob } from "./ways";
import { canDeliver, needsMoney } from "./workflow";

type Order = typeof orders.$inferSelect;
export type Side = { by: "customer"; storeId: string; key: string } | { by: "shop"; storeId: string; orderId: string; personId: string };
const MOST_FILES = { customer: 20, shop: 100 };
const MOST_WAITING = 40;
const MOST_MESSAGES = 300;
const SHOP_ROOM = 100 * 1024 * 1024;

/** Each side reaches the order its own way, and the database holds it to that. Problems come back in words for that side. */
const open = <T>(side: Side, work: (tx: Tx, order: Order) => Promise<T>) => {
  const run = async (tx: Tx) => {
    const [order] = await (side.by === "shop" ? tx.select().from(orders).where(eq(orders.id, side.orderId)) : tx.select().from(orders)).for("update");
    if (!order || !isJob(order.style)) throw new (side.by === "shop" ? StoreProblem : CheckoutProblem)("That order could not be found.");
    return work(tx, order);
  };
  return side.by === "shop" ? asStore(side.storeId, run) : asCheckout(side.storeId, side.key, run);
};
const refuse = (side: Side, text: string): never => { throw new (side.by === "shop" ? StoreProblem : CheckoutProblem)(text); };
export const canTalk = (o: Pick<Order, "status">) => !["waiting", "cancelled", "expired"].includes(o.status);
/** The full files open once the work is paid for. Until then pictures show with a mark across them. */
export const isLocked = (o: Pick<Order, "payment" | "totalMinor">) => o.payment !== "paid" && o.totalMinor > 0;

/** Keeps a file until the message it belongs to is sent. */
export const holdFile = (side: Side, file: Awaited<ReturnType<typeof readFile>>) =>
  open(side, async (tx, order) => {
    if (!canTalk(order)) refuse(side, "This order is closed.");
    const mine = and(eq(orderFiles.orderId, order.id), eq(orderFiles.sender, side.by));
    const [n] = await tx.select({ all: count(), waiting: sql<number>`count(*) filter (where ${orderFiles.messageId} is null)::int` }).from(orderFiles).where(mine);
    if (n!.all >= MOST_FILES[side.by] || n!.waiting >= MOST_WAITING) refuse(side, `An order can hold ${MOST_FILES[side.by]} of your files. Send a link for the rest.`);
    if (side.by === "shop") {
      const [used] = await tx.select({ bytes: sql<string>`coalesce(sum(${orderFiles.size}), 0)` }).from(orderFiles);
      if (Number(used!.bytes) + file.size > SHOP_ROOM) refuse(side, "Your shop has used its 100 MB for files. Files go 30 days after an order closes. Until then, send a link.");
    }
    const [saved] = await tx.insert(orderFiles).values({ ...file, storeId: order.storeId, orderId: order.id, sender: side.by }).returning({ id: orderFiles.id });
    return saved!.id;
  });

export interface Words { body: string; link: string; files: string[] }
async function write(tx: Tx, side: Side, order: Order, kind: "note" | "delivery" | "revision", w: Words) {
  if (!w.body && !w.link && !w.files.length) refuse(side, "Write something, or add a file.");
  const [n] = await tx.select({ n: count() }).from(orderMessages).where(eq(orderMessages.orderId, order.id));
  if (n!.n >= MOST_MESSAGES) refuse(side, "This order has reached its limit of messages. Use WhatsApp or a call from here.");
  const [message] = await tx.insert(orderMessages).values({ storeId: order.storeId, orderId: order.id, sender: side.by, actorId: side.by === "shop" ? side.personId : null, kind, body: w.body, link: w.link }).returning({ id: orderMessages.id });
  if (w.files.length) {
    const put = await tx.update(orderFiles).set({ messageId: message!.id }).where(and(inArray(orderFiles.id, w.files), eq(orderFiles.orderId, order.id), eq(orderFiles.sender, side.by), isNull(orderFiles.messageId)));
    if (put.rowCount !== w.files.length) refuse(side, "A file is missing. Add your files again.");
  }
}
const news = (tx: Tx, order: Order, text: string) => tx.insert(notices).values({ storeId: order.storeId, kind: "order", text, orderId: order.id });
const happened = (tx: Tx, order: Order, what: string, actorId: string | null = null) => tx.insert(orderEvents).values({ storeId: order.storeId, orderId: order.id, what, actorId });

export const sendWords = (side: Side, w: Words) =>
  open(side, async (tx, order) => {
    if (!canTalk(order)) refuse(side, "This order is closed.");
    await write(tx, side, order, "note", w);
    if (side.by === "customer") await news(tx, order, `${order.name} wrote about order ${order.number}`);
    return order.key;
  });

/** The shop hands over the work. */
export const deliver = (side: Extract<Side, { by: "shop" }>, w: Words) =>
  open(side, async (tx, order) => {
    if (!canDeliver(order)) refuse(side, order.status === "sent" ? "This is already delivered. Send a message to add something." : "Start this order before you deliver it.");
    if (needsMoney("sent", order)) refuse(side, "Confirm the payment before you deliver.");
    if (!w.files.length && !w.link) refuse(side, "Add the finished files, or a link to them.");
    await write(tx, side, order, "delivery", w);
    await tx.update(orders).set({ status: "sent", deliveredAt: sql`now()` as never }).where(eq(orders.id, order.id));
    await happened(tx, order, "sent", side.personId);
    await record(tx, side.storeId, side.personId, "order.delivered", { order: order.number });
    return order.key;
  });

export const changesLeft = (o: Pick<Order, "revisions" | "revisionsUsed">) => (o.revisions === null ? Infinity : Math.max(0, o.revisions - o.revisionsUsed));
/** The customer wants something changed. The work goes back to the shop. */
export const askChange = (side: Extract<Side, { by: "customer" }>, w: Words) =>
  open(side, async (tx, order) => {
    if (order.status !== "sent") refuse(side, "There is nothing to change yet.");
    if (!changesLeft(order)) refuse(side, "You have used all the changes in this package. Write to the shop to agree more.");
    if (w.body.length < 5) refuse(side, "Say what should change, in a few words.");
    await write(tx, side, order, "revision", w);
    await tx.update(orders).set({ status: order.style === "shoot" ? "preparing" : "accepted", revisionsUsed: order.revisionsUsed + 1, dueAt: null }).where(eq(orders.id, order.id));
    await happened(tx, order, "revision");
    await news(tx, order, `${order.name} asks for a change to order ${order.number}`);
  });
export const acceptWork = (side: Extract<Side, { by: "customer" }>) =>
  open(side, async (tx, order) => {
    if (order.status !== "sent") refuse(side, "There is nothing to accept yet.");
    if (isLocked(order)) refuse(side, "Pay the shop first. Once they confirm it, the full files open here.");
    await tx.update(orders).set({ status: "completed", closedAt: sql`now()` as never, holding: false }).where(eq(orders.id, order.id));
    await happened(tx, order, "completed");
    await news(tx, order, `${order.name} accepted your work for order ${order.number}`);
  });

/** The customer marks the pictures they want finished. */
export const pickPicture = (side: Extract<Side, { by: "customer" }>, fileId: string, on: boolean) =>
  open(side, async (tx, order) => {
    if (order.style !== "shoot" || order.status !== "preparing") refuse(side, "Pictures can be chosen while the photographer is working on them.");
    const mine = and(eq(orderFiles.orderId, order.id), eq(orderFiles.picked, true));
    if (on && order.photos && (await tx.select({ n: count() }).from(orderFiles).where(mine))[0]!.n >= order.photos) refuse(side, `Your package has ${order.photos} finished ${order.photos === 1 ? "picture" : "pictures"}. Take one off to choose another.`);
    await tx.update(orderFiles).set({ picked: on }).where(and(eq(orderFiles.id, fileId), eq(orderFiles.orderId, order.id), eq(orderFiles.sender, "shop"), sql`${orderFiles.messageId} is not null`, sql`${orderFiles.preview} is not null`));
  });

/** Everything said and sent, oldest first. The files themselves are left where they are. `locked` keeps back the address of finished work, as `fileFor` keeps back its files. */
export async function readWork(tx: Tx, orderId: string, locked = false) {
  const files = await tx.select({ id: orderFiles.id, messageId: orderFiles.messageId, sender: orderFiles.sender, name: orderFiles.name, mime: orderFiles.mime, size: orderFiles.size, picked: orderFiles.picked }).from(orderFiles)
    .where(and(eq(orderFiles.orderId, orderId), sql`${orderFiles.messageId} is not null`)).orderBy(asc(orderFiles.at));
  const messages = await tx.select().from(orderMessages).where(eq(orderMessages.orderId, orderId)).orderBy(asc(orderMessages.at));
  const held = (m: (typeof messages)[number]) => locked && m.kind === "delivery" && m.link !== "";
  return messages.map((m) => ({ id: m.id, at: m.at, sender: m.sender, kind: m.kind, body: m.body, link: held(m) ? "" : m.link, held: held(m), files: files.filter((f) => f.messageId === m.id) }));
}
export type Message = Awaited<ReturnType<typeof readWork>>[number];

/** One file, as the person asking may have it. Null hides whether it exists. */
export async function fileFor(side: Side, fileId: string, small: boolean) {
  if (!/^[0-9a-f-]{36}$/.test(fileId)) return imageResponse(null, "");
  const find = async (tx: Tx) => {
    const [order] = await (side.by === "shop" ? tx.select().from(orders).where(eq(orders.id, side.orderId)) : tx.select().from(orders));
    if (!order) return null;
    const [file] = await tx.select().from(orderFiles).where(and(eq(orderFiles.id, fileId), eq(orderFiles.orderId, order.id), sql`${orderFiles.messageId} is not null`));
    return file ? { file, locked: side.by === "customer" && file.sender === "shop" && isLocked(order) } : null;
  };
  const found = side.by === "shop" ? await asStore(side.storeId, find) : await asCheckout(side.storeId, side.key, find);
  if (!found || ((small || found.locked) && !found.file.preview)) return imageResponse(null, "");
  const { file, locked } = found;
  if (locked || small) return imageResponse({ bytes: locked ? await marked(file.preview!) : file.preview!, mime: "image/webp" }, "private, no-store");
  return new Response(new Uint8Array(file.bytes), {
    headers: { "Content-Type": file.mime, "Content-Disposition": `attachment; filename="${file.name.replace(/[^\x20-\x7e]|["\\]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(file.name).replace(/['()]/g, escape)}`, "Cache-Control": "private, no-store", "Content-Security-Policy": "default-src 'none'; sandbox" },
  });
}
