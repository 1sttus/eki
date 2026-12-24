// Applies migrations in order, each in its own transaction. Safe to run repeatedly.
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";
import { connection } from "../src/db/connection.mjs";

const { DATABASE_URL, APP_DB_PASSWORD } = process.env;
if (!DATABASE_URL || !APP_DB_PASSWORD) throw new Error("Set DATABASE_URL and APP_DB_PASSWORD");

const db = new pg.Client(connection(DATABASE_URL));
await db.connect();
try {
  await db.query("select pg_advisory_lock(715001)");
  const { rowCount } = await db.query("select 1 from pg_roles where rolname = 'eki_app'");
  await db.query(
    `${rowCount ? "alter" : "create"} role eki_app login noinherit password ${pg.escapeLiteral(APP_DB_PASSWORD)}`,
  );
  await db.query("create table if not exists schema_migrations (name text primary key, at timestamptz not null default now())");
  const done = new Set((await db.query("select name from schema_migrations")).rows.map((r) => r.name));
  const dir = new URL("../migrations/", import.meta.url);
  for (const name of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(name)) continue;
    await db.query("begin");
    try {
      await db.query(await readFile(new URL(name, dir), "utf8"));
      await db.query("insert into schema_migrations (name) values ($1)", [name]);
      await db.query("commit");
    } catch (error) {
      await db.query("rollback");
      throw error;
    }
    console.log("Applied", name);
  }
} finally {
  await db.end();
}
