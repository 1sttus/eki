import { sql } from "drizzle-orm";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import { env } from "@/lib/env";
import { connection } from "./connection.mjs";

/** The app logs in as eki_app, which has no rights until it takes on one of the roles below. */
function appPool() {
  const url = new URL(env.databaseUrl);
  // Supabase's pooler reads the project from the user name: eki_app.<project>
  url.username = ["eki_app", ...url.username.split(".").slice(1)].join(".");
  url.password = encodeURIComponent(env.appDbPassword);
  // 6543 is Supabase's port for hosts that start many copies of the app, so each copy holds only a few connections.
  const max = url.port === "6543" ? 3 : 10;
  const pool = new pg.Pool({ ...connection(url.toString()), max, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 });
  // On Vercel, closes idle connections before the app is paused. Does nothing on other hosts.
  attachDatabasePool(pool);
  // An idle connection that drops is replaced on next use. Without a listener it would stop the server.
  pool.on("error", (error) => console.error("Idle database connection lost:", error.message));
  return pool;
}

const held = globalThis as unknown as { ekiPool?: pg.Pool; ekiDb?: NodePgDatabase };
const pool = () => (held.ekiPool ??= appPool());
const db = () => (held.ekiDb ??= drizzle(pool()));

/** People and two-step records only. Used by the accounts module and nothing else. */
export async function asAuth<T>(work: (db: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  let broken: Error | undefined;
  try {
    await client.query("begin");
    await client.query("select set_config('role', 'eki_auth', true), set_config('search_path', 'accounts', true)");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch((e: Error) => (broken = e));
    throw error;
  } finally {
    client.release(broken);
  }
}

export type Tx = Parameters<Parameters<NodePgDatabase["transaction"]>[0]>[0];
type Role = "eki_account" | "eki_tenant" | "eki_public" | "eki_admin" | "eki_checkout";
type Setting = "app.store_id" | "app.user_id" | "app.order_key";

function as<T>(role: Role, settings: Partial<Record<Setting, string>>, work: (tx: Tx) => Promise<T>) {
  return db().transaction(async (tx) => {
    // "local" ends these with the transaction, so a pooled connection never carries them over.
    await tx.execute(sql`select set_config('role', ${role}, true)`);
    for (const [name, value] of Object.entries(settings)) await tx.execute(sql`select set_config(${name}, ${value}, true)`);
    return work(tx);
  });
}

/**
 * Work on one shop's data. The database hides every other shop's rows.
 * Call requireStore() first: this trusts that the person belongs to the shop.
 */
export const asStore = <T>(storeId: string, work: (tx: Tx) => Promise<T>) => as("eki_tenant", { "app.store_id": storeId }, work);
export const asPerson = <T>(userId: string, work: (tx: Tx) => Promise<T>) => as("eki_account", { "app.user_id": userId }, work);
export const asPublic = <T>(work: (tx: Tx) => Promise<T>) => as("eki_public", {}, work);
/** Call requireAdmin() first. */
export const asAdmin = <T>(work: (tx: Tx) => Promise<T>) => as("eki_admin", {}, work);
/**
 * Placing or following one order. The key is the secret in the customer's link, and no other order can be read.
 * A new order is accepted only for `buyerId`, who must be the person signed in.
 */
export const asCheckout = <T>(storeId: string, orderKey: string, work: (tx: Tx) => Promise<T>, buyerId = "") =>
  as("eki_checkout", { "app.store_id": storeId, "app.order_key": orderKey, "app.user_id": buyerId }, work);
