import { createHash } from "node:crypto";
import { env } from "@/lib/env";
import { appUrl, shopUrl } from "@/lib/shop-url";
import { deliverMail, queueMail, type Queued } from "@/modules/mail/outbox";
import { moneyIn, orderForCustomer } from "./checkout";
import { bookedText, isJob } from "./ways";

export type Moment = "placed" | "paid" | "review" | "accepted" | "ready" | "sent" | "rider" | "completed" | "cancelled" | "declined" | "expired" | "refunded" | "refund_asked" | "refund_declined" | "moved" | "wrote";

/** Emails the customer, and the shop when it has something to do. Follows each shop's own choices. Safe to call twice for the same news. */
export async function tell(storeId: string, key: string, moment: Moment) {
  if (!env.resendKey) return;
  try {
    const found = await orderForCustomer(storeId, key);
    if (!found) return;
    const { order: o, shop, lines, requests } = found;
    const total = moneyIn(shop.country, o.totalMinor, o.currency), name = shop.store.name;
    const list = lines.map((l) => `${l.quantity} x ${l.name}${l.choices ? ` (${l.choices})` : ""}`).join("\n") + (o.bookedFor ? `\nDay asked for: ${bookedText(o, shop.country.locale)}` : "");
    // Paid, but the order had closed and the goods are gone.
    const late = moment === "paid" && (o.status === "expired" || o.status === "cancelled");
    const booking = Boolean(o.doneAt) && !isJob(o.style), job = isJob(o.style);
    const atOnce = moment === "placed" && booking && o.status === "accepted";
    const say: Record<Moment, [string, string] | null> = {
      placed: atOnce && o.method !== "transfer" ? [`You are booked with ${name}`, `Your booking is ${o.number}. See your time, or change it, on its page.`] : [`We have your ${booking ? "booking" : "order"} ${o.number}`, o.method === "transfer" ? booking ? "Your booking is held for 24 hours. The account to pay into is on its page." : "Your order is held for 24 hours. The account to pay into is on your order page." : "The shop will confirm it soon."],
      paid: late ? [`Your payment for order ${o.number} came late`, `Your payment of ${total} arrived after the order had closed. ${name} will refund you or agree something else with you.`] : [`Payment received for order ${o.number}`, `${name} has your payment of ${total}.`],
      review: [`We are checking your payment for order ${o.number}`, `The payment that came in does not match your order. ${name} is looking into it.`],
      accepted: o.style === "project" ? [`${name} has started on order ${o.number}`, "You can write to the shop and send files on your order page."] : booking ? [`Booking ${o.number} is agreed`, `${name} has accepted your booking.`] : [`Order ${o.number} is accepted`, `${name} has accepted your order.`],
      ready: booking ? null : o.pickup ? [`Order ${o.number} is ready to collect`, shop.settings.pickupNote || "Your order is ready to collect."] : null,
      sent: job ? [`Your work for order ${o.number} is ready`, "Look at it on your order page. Accept it there, or ask for a change."] : [`Order ${o.number} is on its way`, o.riderBy === "shop" && o.riderName ? `Your order has left the shop with ${o.riderName}, ${o.riderPhone}.` : "Your order has left the shop."],
      // Before it leaves, the rider's name comes with the message that it is on its way.
      rider: o.status === "sent" && o.riderBy === "shop" && o.riderName ? [`Your rider for order ${o.number}`, `${o.riderName} is bringing your order. Their number is ${o.riderPhone}.`] : null,
      moved: [`Your booking with ${name} has a new time`, `It is now ${bookedText(o, shop.country.locale)}.`],
      wrote: [`${name} wrote to you about order ${o.number}`, "Read it and answer on your order page."],
      completed: [`${booking ? "Booking" : "Order"} ${o.number} is complete`, `Thank you for shopping with ${name}.`],
      cancelled: [`Order ${o.number} is cancelled`, o.cancelReason || "Your order has been cancelled."],
      declined: [`${name} could not take order ${o.number}`, o.cancelReason],
      expired: [`Order ${o.number} has closed`, "It was not paid in time, so the goods went back on sale. If money has left your account, reply to this email or message the shop."],
      refunded: [`A refund for order ${o.number}`, `${name} has refunded ${moneyIn(shop.country, o.refundedMinor, o.currency)} in total. It can take a few days to reach you.`],
      refund_asked: [`We have your refund request for order ${o.number}`, `${name} will look at it and answer you.`],
      refund_declined: [`About your refund request for order ${o.number}`, `${name} has not agreed to this refund. ${requests[0]?.answer ?? ""}`.trim()],
    };
    // Some news can happen more than once to one order. This tells each time apart.
    const which = moment === "refunded" ? o.refundedMinor : moment.startsWith("refund_") ? requests[0]?.id : moment === "moved" ? `${o.bookedFor} ${o.bookedTime}` : moment === "wrote" || moment === "sent" ? found.work.at(-1)?.id ?? "" : moment === "rider" ? createHash("sha256").update(o.riderName + o.riderPhone).digest("hex").slice(0, 16) : "";
    const once = (to: string) => `${moment}:${o.id}:${which}:${to}`;
    const words = say[moment];
    const mails: Queued[] = [];
    if (words && o.email && shop.settings.emailCustomers)
      mails.push({ storeId, orderId: o.id, once: once("customer"), from: name, replyTo: shop.profile.email || undefined, to: o.email, subject: words[0], lines: [`Hello ${o.name},`, words[1], list, `Total: ${total}`], link: { text: "See your order", url: shopUrl(shop.slug, `/order/${key}`) } });
    const news: Partial<Record<Moment, [string, string]>> = {
      placed: [`New ${booking ? "booking" : "order"} ${o.number}, ${total}`, `${o.name} ${booking ? "would like to book" : "ordered from"} ${name}.`],
      ...(late ? { paid: [`Order ${o.number} was paid after it closed`, `${o.name} paid ${total} too late. Refund it, or agree something else with them.`] as [string, string] }
        : o.method === "paystack" ? { paid: [`New paid order ${o.number}, ${total}`, `${o.name} ordered from ${name}.`] as [string, string] } : {}),
      review: [`Check the payment for order ${o.number}`, "Money came in that does not match this order. Do not send the goods yet."],
      refund_asked: [`${o.name} asks for a refund for order ${o.number}`, `They say: ${requests[0]?.reason ?? ""}`],
    };
    const mine = news[moment];
    if (mine && shop.profile.email && shop.settings.emailOrders)
      mails.push({ storeId, orderId: o.id, once: once("shop"), to: shop.profile.email, subject: mine[0], lines: [mine[1], list, `Total: ${total}`], link: { text: "Open the order", url: appUrl(`/stores/${storeId}/orders/${o.id}`) } });
    await deliverMail(await queueMail(mails));
  } catch (error) {
    // The order itself is done. An email must not undo it.
    console.error("Could not send order emails:", error);
  }
}
