import { sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import { env } from "@/lib/env";

/** The app logs in as eki_app, which has no rights until it takes on one of the roles below. */
function appPool(options?: string, max = 10) {
  const url = new URL(env.databaseUrl);
  url.username = "eki_app";
  url.password = encodeURIComponent(env.appDbPassword);
  return new pg.Pool({ connectionString: url.toString(), max, options, idleTimeoutMillis: 30_000 });
}

const held = globalThis as unknown as { ekiDb?: NodePgDatabase; ekiAuthPool?: pg.Pool };
const db = () => (held.ekiDb ??= drizzle(appPool()));
/** Sign-in tables only. Used by the accounts module and nothing else. */
export const authPool = () => (held.ekiAuthPool ??= appPool("-c role=eki_auth -c search_path=auth", 5));

export type Tx = Parameters<Parameters<NodePgDatabase["transaction"]>[0]>[0];
type Role = "eki_account" | "eki_tenant" | "eki_public" | "eki_admin";

function as<T>(role: Role, setting: "app.store_id" | "app.user_id" | null, value: string, work: (tx: Tx) => Promise<T>) {
  return db().transaction(async (tx) => {
    // "local" ends both with the transaction, so a pooled connection never carries them over.
    await tx.execute(sql`select set_config('role', ${role}, true)`);
    if (setting) await tx.execute(sql`select set_config(${setting}, ${value}, true)`);
    return work(tx);
  });
}

/**
 * Work on one shop's data. The database hides every other shop's rows.
 * Call requireStore() first: this trusts that the person belongs to the shop.
 */
export const asStore = <T>(storeId: string, work: (tx: Tx) => Promise<T>) => as("eki_tenant", "app.store_id", storeId, work);
export const asPerson = <T>(userId: string, work: (tx: Tx) => Promise<T>) => as("eki_account", "app.user_id", userId, work);
export const asPublic = <T>(work: (tx: Tx) => Promise<T>) => as("eki_public", null, "", work);
/** Call requireAdmin() first. */
export const asAdmin = <T>(work: (tx: Tx) => Promise<T>) => as("eki_admin", null, "", work);
