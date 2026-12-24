import { expect, test } from "vitest";
import { connection } from "@/db/connection.mjs";

test("Supabase is always reached with a checked certificate, whatever the address says", () => {
  const settings = connection("postgresql://eki_app.ref:pw@aws-0-eu-central-1.pooler.supabase.com:6543/postgres?sslmode=disable");
  expect(settings).toMatchObject({ ssl: { rejectUnauthorized: true, ca: expect.stringContaining("BEGIN CERTIFICATE") } });
  expect(settings.connectionString).toBe("postgresql://eki_app.ref:pw@aws-0-eu-central-1.pooler.supabase.com:6543/postgres");
  expect(connection("postgresql://postgres:pw@db.ref.supabase.co:5432/postgres").ssl).toBeDefined();
});
test("other databases keep their own settings", () => {
  for (const address of ["postgres://a:b@127.0.0.1/eki?sslmode=disable", "postgres://a:b@supabase.com.evil.example/eki"])
    expect(connection(address)).toEqual({ connectionString: address });
});
