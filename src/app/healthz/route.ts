import { sql } from "drizzle-orm";
import { asPublic } from "@/db/client";

export async function GET() {
  try {
    await asPublic((tx) => tx.execute(sql`select 1`));
    return new Response("ok");
  } catch {
    return new Response("database unavailable", { status: 503 });
  }
}
