import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";
import { authPool } from "@/db/client";
import { env } from "@/lib/env";

// Authenticator codes (RFC 6238) for administrators, kept here because Clerk charges for them.
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const MAX_FAILURES = 5;

export function base32(bytes: Buffer) {
  const bits = [...bytes].map((b) => b.toString(2).padStart(8, "0")).join("");
  return (bits.match(/.{1,5}/g) ?? []).map((b) => ALPHABET[parseInt(b.padEnd(5, "0"), 2)]).join("");
}

export function codeAt(secret: Buffer, step: number) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac("sha1", secret).update(counter).digest();
  return ((mac.readUInt32BE(mac[19]! & 15) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
}

const key = (use: string) => Buffer.from(hkdfSync("sha256", env.twoStepSecret, "", `eki ${use}`, 32));
function encrypt(value: Buffer, owner: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key("two-step secret"), iv).setAAD(Buffer.from(owner));
  const body = Buffer.concat([cipher.update(value), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}
function decrypt(value: Buffer, owner: string) {
  const decipher = createDecipheriv("aes-256-gcm", key("two-step secret"), value.subarray(0, 12)).setAAD(Buffer.from(owner));
  decipher.setAuthTag(value.subarray(12, 28));
  return Buffer.concat([decipher.update(value.subarray(28)), decipher.final()]);
}
const hashCode = (code: string) => createHmac("sha256", key("backup codes")).update(code).digest("hex");

export async function isSetUp(userId: string) {
  return (await authPool().query("select 1 from two_step where user_id = $1 and confirmed_at is not null", [userId])).rowCount === 1;
}

export async function hasPass(sessionId: string, userId: string) {
  return (await authPool().query("select 1 from two_step_pass where session_id = $1 and user_id = $2 and expires_at > now()", [sessionId, userId])).rowCount === 1;
}

/** Makes a new secret. Returns null if two-step sign-in is already on, so this can never replace a working one. */
export async function begin(userId: string) {
  const secret = randomBytes(20);
  const codes = Array.from({ length: 10 }, () => base32(randomBytes(10)).slice(0, 10));
  const { rowCount } = await authPool().query(
    `insert into two_step (user_id, secret, backup_codes) values ($1, $2, $3)
     on conflict (user_id) do update set secret = excluded.secret, backup_codes = excluded.backup_codes
     where two_step.confirmed_at is null`,
    [userId, encrypt(secret, userId), codes.map(hashCode)],
  );
  return rowCount ? { key: base32(secret), codes } : null;
}

/** Checks a code and, if it is right, opens administration to this session for 12 hours. */
export async function verify(userId: string, sessionId: string, input: string, now = Date.now()): Promise<"ok" | "first" | "wrong" | "locked"> {
  const code = input.replace(/\s/g, "").toUpperCase();
  const db = await authPool().connect();
  try {
    await db.query("begin");
    // The lock makes parallel guesses queue up, so none escapes the count.
    const row = (await db.query("select * from two_step where user_id = $1 for update", [userId])).rows[0];
    let result: "ok" | "first" | "wrong" | "locked" = "wrong";
    if (row?.locked_until && row.locked_until.getTime() > now) result = "locked";
    else if (row) {
      const secret = decrypt(row.secret, userId);
      const current = Math.floor(now / 30_000);
      const step = /^\d{6}$/.test(code)
        ? [current, current - 1, current + 1].find((s) => s > Number(row.last_step) && timingSafeEqual(Buffer.from(codeAt(secret, s)), Buffer.from(code)))
        : undefined;
      const hash = hashCode(code);
      const backup = step === undefined && row.confirmed_at && row.backup_codes.includes(hash);
      if (step !== undefined || backup) {
        result = row.confirmed_at ? "ok" : "first";
        await db.query(
          `update two_step set failures = 0, locked_until = null, confirmed_at = coalesce(confirmed_at, now()),
             last_step = greatest(last_step, $2), backup_codes = array_remove(backup_codes, $3) where user_id = $1`,
          [userId, step ?? 0, hash],
        );
        await db.query("delete from two_step_pass where expires_at < now()");
        await db.query(
          `insert into two_step_pass (session_id, user_id, expires_at) values ($1, $2, now() + interval '12 hours')
           on conflict (session_id) do update set user_id = excluded.user_id, expires_at = excluded.expires_at`,
          [sessionId, userId],
        );
      } else {
        const lock = row.failures + 1 >= MAX_FAILURES;
        await db.query("update two_step set failures = $2, locked_until = $3 where user_id = $1", [userId, lock ? 0 : row.failures + 1, lock ? new Date(now + 15 * 60_000) : null]);
      }
    }
    await db.query("commit");
    return result;
  } catch (error) {
    await db.query("rollback");
    throw error;
  } finally {
    db.release();
  }
}
