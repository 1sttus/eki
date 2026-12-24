// Makes an existing, verified account a platform administrator.
//   npm run admin:grant -- person@example.com
import pg from "pg";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) throw new Error("Give the email address of an existing EKI account");
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  const { rows } = await db.query(`select id, "emailVerified" from auth."user" where email = $1`, [email]);
  if (!rows[0]) throw new Error("No account uses that email address");
  if (!rows[0].emailVerified) throw new Error("That account has not confirmed its email address yet");
  await db.query("insert into platform_admins (user_id) values ($1) on conflict do nothing", [rows[0].id]);
  await db.query(
    "insert into audit_log (actor_kind, action, details) values ('system', 'admin.granted', jsonb_build_object('user_id', $1::text))",
    [rows[0].id],
  );
  console.log("Done. They must turn on two-step sign-in before the administration area opens.");
} finally {
  await db.end();
}
