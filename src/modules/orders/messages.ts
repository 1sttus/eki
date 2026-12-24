import { env } from "@/lib/env";
import { urlFor } from "@/lib/hosts";
import { sendMail } from "@/modules/mail/send";
import { moneyIn, orderForCustomer } from "./checkout";

export type Moment = "placed" | "paid" | "accepted" | "ready" | "sent" | "completed" | "cancelled" | "refunded";

/** Emails the customer, and the shop when something new arrives. Follows each shop's own choices. */
export async function tell(storeId: string, key: string, moment: Moment) {
  if (!env.resendKey) return;
  try {
    const found = await orderForCustomer(storeId, key);
    if (!found) return;
    const { order: o, shop, lines } = found;
    const total = moneyIn(shop.country, o.totalMinor, o.currency);
    const list = lines.map((l) => `${l.quantity} x ${l.name}${l.choices ? ` (${l.choices})` : ""}`).join("\n");
    const refunded = moneyIn(shop.country, o.refundedMinor, o.currency);
    const say: Record<Moment, [string, string] | null> = {
      placed: [`We have your order ${o.number}`, o.method === "transfer" ? "Your order is held for 24 hours. The account to pay into is on your order page." : "The shop will confirm it soon."],
      paid: [`Payment received for order ${o.number}`, `${shop.store.name} has your payment of ${total}.`],
      accepted: [`Order ${o.number} is accepted`, `${shop.store.name} has accepted your order.`],
      ready: o.pickup ? [`Order ${o.number} is ready to collect`, shop.settings.pickupNote || "Your order is ready to collect."] : null,
      sent: [`Order ${o.number} is on its way`, "Your order has left the shop."],
      completed: [`Order ${o.number} is complete`, `Thank you for shopping with ${shop.store.name}.`],
      cancelled: [`Order ${o.number} is cancelled`, o.cancelReason || "Your order has been cancelled."],
      refunded: [`A refund for order ${o.number}`, `${shop.store.name} has refunded ${refunded} in total.`],
    };
    const words = say[moment];
    const jobs: Promise<unknown>[] = [];
    if (words && o.email && shop.settings.emailCustomers)
      jobs.push(sendMail({ from: shop.store.name, replyTo: shop.profile.email || undefined, to: o.email, subject: words[0], lines: [`Hello ${o.name},`, words[1], list, `Total: ${total}`], link: { text: "See your order", url: urlFor(env.baseDomain, shop.slug, `/order/${key}`) } }));
    const news = moment === "paid" && o.method === "paystack" ? "New paid order" : moment === "placed" ? "New order" : null;
    if (news && shop.profile.email && shop.settings.emailOrders)
      jobs.push(sendMail({ to: shop.profile.email, subject: `${news} ${o.number}, ${total}`, lines: [`${o.name} ordered from ${shop.store.name}.`, list, `Total: ${total}`], link: { text: "Open the order", url: urlFor(env.baseDomain, "app", `/stores/${storeId}/orders/${o.id}`) } }));
    await Promise.all(jobs);
  } catch (error) {
    console.error("Could not send order emails:", error);
  }
}
