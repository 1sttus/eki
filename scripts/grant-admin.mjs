// Makes an existing, verified account a platform administrator.
//   npm run admin:grant -- person@example.com
import pg from "pg";
import { connection } from "../src/db/connection.mjs";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) throw new Error("Give the email address of an existing èki account");
const db = new pg.Client(connection(process.env.DATABASE_URL));
await db.connect();
try {
  const { rows } = await db.query(`select id from accounts."user" where lower(email) = $1 and clerk_id is not null`, [email]);
  if (!rows[0]) throw new Error("No account uses that email address. They need to sign up on èki and confirm it first");
  if (rows.length > 1) throw new Error("More than one account has used that email address. Ask a developer to pick the right one");
  await db.query("insert into platform_admins (user_id) values ($1) on conflict do nothing", [rows[0].id]);
  await db.query(
    "insert into audit_log (actor_kind, action, details) values ('system', 'admin.granted', jsonb_build_object('user_id', $1::text))",
    [rows[0].id],
  );
  console.log("Done. They must turn on two-step sign-in before the administration area opens.");
} finally {
  await db.end();
}
