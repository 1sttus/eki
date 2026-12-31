import { placeOf } from "@/modules/marketplace/listing";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatDate } from "@/components/ui";
import type { activity } from "@/modules/administration/service";

export const Table = ({ head, children }: { head: string[]; children: ReactNode }) => (
  <div className="overflow-x-auto"><table className="w-full min-w-2xl text-left [&_td]:border-t-2 [&_td]:border-line [&_td]:py-3 [&_td]:pr-5 [&_td]:align-top [&_th]:pb-2 [&_th]:pr-5"><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
);
export const Search = ({ q, label }: { q: string; label: string }) => (
  <form className="my-6 flex max-w-xl gap-3" role="search"><input className="input" name="q" defaultValue={q} aria-label={label} placeholder={label} /><button className="btn">Search</button></form>
);
export const status = (s: { suspendedAt: Date | null; publishedAt: Date | null }) => (s.suspendedAt ? "Suspended" : s.publishedAt ? "Open" : "Not open");

const places = { none: "Has not asked", waiting: "Waiting for you", listed: "On the market", ended: "Subscription ended", refused: "Refused" };
export const place = (s: { listing: Parameters<typeof placeOf>[0] }) => places[placeOf(s.listing)];

const names: Record<string, string> = {
  "market.asked": "Asked to join the market", "market.approved": "Put the shop on the market", "market.refused": "Kept the shop off the market",
  "store.created": "Started a shop", "store.published": "Opened the shop", "store.closed": "Closed the shop", "store.suspended": "Suspended the shop", "admin.two_step_on": "Turned on two-step sign-in",
  "store.reinstated": "Reinstated the shop", "address.set": "Set the address", "details.updated": "Changed business details", "template.set": "Changed the design", "design.moved": "Moved the shop to another design", "design.added": "Added a design to the vault", "design.changed": "Changed a design in the vault",
  "look.updated": "Changed the look", "logo.set": "Uploaded a logo", "category.set": "Changed the category", "product.added": "Added a product",
  "product.updated": "Changed a product", "product.deleted": "Deleted a product", "admin.granted": "Made someone an administrator",
  "order.moved": "Moved an order on", "order.paid": "Confirmed a payment", "order.cancelled": "Cancelled an order", "order.declined": "Turned down an order", "order.refund_declined": "Refused a refund request", "order.rider": "Named a rider", "order.sold": "Recorded a sale in person", "mail.again": "Tried an email again", "order.refunded": "Refunded an order",
  "stock.set": "Changed stock", "products.imported": "Added products from a spreadsheet", "customer.updated": "Changed a customer's details", "customer.forgotten": "Removed a customer's details",
  "discount.added": "Made a discount code", "discount.on": "Turned on a discount code", "discount.off": "Turned off a discount code", "data.downloaded": "Downloaded records",
  "courier.approved": "Approved a delivery person", "courier.refused": "Refused a delivery person", "order.asked_rider": "Asked someone to deliver",
  "team.invited": "Invited someone", "team.joined": "Joined the team", "team.role": "Changed someone's role", "team.removed": "Removed someone from the team", "settings.updated": "Changed settings",
};
export const ActivityTable = ({ rows, shops = true }: { rows: Awaited<ReturnType<typeof activity>>; shops?: boolean }) =>
  rows.length ? (
    <Table head={["When (Lagos time)", "Who", "What", ...(shops ? ["Shop"] : [])]}>
      {rows.map((r) => (
        <tr key={r.id}>
          <td className="whitespace-nowrap">{formatDate(r.at)}</td>
          <td>{r.person ?? "System"}{r.kind === "admin" && " (administrator)"}</td>
          <td>{names[r.action] ?? r.action}{Object.values(r.details).some(Boolean) && r.action !== "admin.granted" && <span className="block text-soft">{Object.values(r.details).filter(Boolean).join(", ")}</span>}</td>
          {shops && <td>{r.storeId && <Link className="link" href={`/shops/${r.storeId}`}>{r.store || "Unnamed shop"}</Link>}</td>}
        </tr>
      ))}
    </Table>
  ) : <p className="text-soft">Nothing has happened yet.</p>;
