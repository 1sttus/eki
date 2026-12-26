// Fills a database on this machine with the practice shops: node scripts/demo/seed-local.mjs postgres://...
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import sharp from "sharp";

const url = process.argv[2] ?? "";
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error("This only fills a database on your own machine.");
const db = new pg.Client(url);
await db.connect();
const text = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const tables = (await db.query("select relname as tablename from pg_class where relnamespace = 'public'::regnamespace and relforcerowsecurity")).rows.map((r) => r.tablename);
const force = (on) => db.query(tables.map((t) => `alter table public."${t}" ${on ? "" : "no "}force row level security`).join(";"));
await db.query("begin");
await force(false);
await db.query("create temp table seed_images (name text, bytes bytea, width int, height int); create temp table seed_input (owner uuid, shops jsonb, real_slug text, real_products jsonb)");
const folder = new URL("../../public/demo/", import.meta.url);
for (const file of readdirSync(folder)) {
  const bytes = readFileSync(new URL(file, folder));
  const { width, height } = await sharp(bytes).metadata();
  await db.query("insert into seed_images values ($1, $2, $3, $4)", [file.replace(".webp", ""), bytes, width, height]);
}
const owner = (await db.query(`with old as (select id from accounts."user" where email = 'demo-owner@example.com'),
  made as (insert into accounts."user" (name, email) select 'Demo Owner', 'demo-owner@example.com' where not exists (select 1 from old) returning id) select id from old union all select id from made`)).rows[0].id;
await db.query("insert into seed_input values ($1, $2, $3, $4)", [owner, text("shops.json"), process.argv[3] ?? null, text("eplus.json")]);
await db.query(text("seed.sql"));
await force(true);
await db.query("commit");
console.log("Done");
await db.end();
