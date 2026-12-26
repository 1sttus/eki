import { sql } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { marketListings } from "@/db/schema";

export type Place = "none" | "waiting" | "listed" | "ended" | "refused";
interface Listing { askedAt: Date; decidedAt: Date | null; approved: boolean; paidUntil: string | null }

/** Where a shop stands with the market. The database applies the same rule to what shoppers can see. */
export function placeOf(listing: Listing | null | undefined, today = new Date().toISOString().slice(0, 10)): Place {
  if (!listing) return "none";
  if (listing.approved && (!listing.paidUntil || listing.paidUntil >= today)) return "listed";
  if (!listing.decidedAt || listing.askedAt > listing.decidedAt) return "waiting";
  return listing.approved ? "ended" : "refused";
}

/** A shop's own view of its place. How the subscription was paid is for administrators only. */
export async function readListing(tx: Tx) {
  const [found] = await tx.select({ askedAt: marketListings.askedAt, decidedAt: marketListings.decidedAt, approved: marketListings.approved, paidUntil: marketListings.paidUntil, reason: marketListings.reason }).from(marketListings);
  return { place: placeOf(found), paidUntil: found?.paidUntil ?? null, reason: found?.reason ?? "" };
}

/** Asks èki for a place, or asks again after a refusal or once a subscription has ended. */
export const askForPlace = (tx: Tx, storeId: string) =>
  tx.execute(sql`insert into market_listings (store_id) values (${storeId}) on conflict (store_id) do update set asked_at = now()`);
