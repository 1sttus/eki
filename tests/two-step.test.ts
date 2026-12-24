// Administrators' two-step codes, against real PostgreSQL.
import { randomBytes } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, expect, test } from "vitest";
import { base32, begin, codeAt, hasPass, isSetUp, verify } from "@/modules/accounts/two-step";

process.env.TWO_STEP_SECRET ??= randomBytes(32).toString("hex");
const owner = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const newPerson = async () =>
  (await owner.query(`insert into accounts."user" (name, email) values ('T', $1) returning id`, [`${crypto.randomUUID()}@example.com`])).rows[0].id as string;
const decode = (text: string) => {
  const bits = [...text].map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("");
  return Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
};
const now = Date.now();
const code = (key: string, at = now) => codeAt(decode(key), Math.floor(at / 30_000));
let id: string;
beforeAll(async () => void (id = await newPerson()));
afterAll(() => owner.end());

test("codes match the published examples", () => {
  const secret = Buffer.from("12345678901234567890");
  expect(base32(secret)).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  expect([59, 1111111109, 1234567890, 20000000000].map((t) => codeAt(secret, Math.floor(t / 30)))).toEqual(["287082", "081804", "005924", "353130"]);
});

test("setting up, using a code once, and backup codes", async () => {
  const s = `sess_${id}`;
  const made = (await begin(id))!;
  expect(await isSetUp(id)).toBe(false);
  expect(await verify(id, s, made.codes[0]!, now), "a backup code cannot finish setting up").toBe("wrong");
  expect(await hasPass(s, id)).toBe(false);
  expect(await verify(id, s, code(made.key), now)).toBe("first");
  expect(await isSetUp(id)).toBe(true);
  expect(await hasPass(s, id)).toBe(true);
  // A pass belongs to one session and one person.
  expect(await hasPass(`${s}x`, id)).toBe(false);
  expect(await hasPass(s, await newPerson())).toBe(false);
  expect(await begin(id), "a working secret must not be replaced").toBeNull();
  expect(await verify(id, s, code(made.key), now), "a seen code must not work again").toBe("wrong");
  expect(await verify(id, s, code(made.key, now + 30_000), now + 30_000)).toBe("ok");
  expect(await verify(id, s, made.codes[1]!.toLowerCase(), now)).toBe("ok");
  expect(await verify(id, s, made.codes[1]!, now)).toBe("wrong");
  const { rows } = await owner.query("select * from accounts.two_step where user_id = $1", [id]);
  expect(rows[0].secret.includes(decode(made.key))).toBe(false);
  expect(JSON.stringify(rows[0].backup_codes)).not.toContain(made.codes[2]);
  await owner.query("update accounts.two_step_pass set expires_at = now() where session_id = $1", [s]);
  expect(await hasPass(s, id)).toBe(false);
});

test("five wrong codes at once lock it, even for the right code", async () => {
  const person = await newPerson();
  const made = (await begin(person))!;
  const s = `sess_${person}`;
  const guesses = await Promise.all(Array.from({ length: 12 }, () => verify(person, s, "not a code", now)));
  expect(guesses.filter((g) => g === "wrong")).toHaveLength(5);
  expect(await verify(person, s, code(made.key), now)).toBe("locked");
  const later = now + 16 * 60_000;
  expect(await verify(person, s, code(made.key, later), later)).toBe("first");
});
