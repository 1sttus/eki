import pg from "pg";
import http from "node:http";
import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { setupClerkTestingToken } from "@clerk/testing/playwright";
import { expect, type Page } from "@playwright/test";
import sharp from "sharp";

export const url = (sub: string | null, path = "/") => `http://${sub ? `${sub}.` : ""}localhost:3100${path}`;
/** Where èki says a shop is. Run with SHOP_SUBDOMAINS=yes to test shops on their own addresses. */
export const own = process.env.SHOP_SUBDOMAINS === "yes";
export const shopAt = (slug: string, path = "") => (own ? url(slug, path || "/") : url(null, `/shop/${slug}${path}`));
export const unique = () => Math.random().toString(36).slice(2, 9);
/** Long and random, because Clerk refuses passwords known from breaches. */
export const password = `ukwu ${unique()} ${unique()}`;
/** Clerk treats these addresses as tests: nothing is sent and the code is always the same. */
export const address = (name: string) => `${name}-${unique()}+clerk_test@example.com`;
export const emailCode = "424242";

export async function signUp(page: Page, name: string, email: string, shop = "", query = shop ? `?shop=${encodeURIComponent(shop)}` : "?next=/new") {
  await setupClerkTestingToken({ page });
  await page.goto(url("app", `/sign-up${query}`));
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Phone number").fill("08031234567");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
}

export async function confirmEmail(page: Page, then = "Start your shop") {
  await page.getByLabel("Code from the email").fill(emailCode);
  await page.getByRole("button", { name: "Confirm email" }).click();
  await expect(page.getByRole("heading", { name: then })).toBeVisible();
}

export async function signIn(page: Page, email: string, secret = password, sub = "app") {
  await setupClerkTestingToken({ page });
  await page.goto(url(sub, "/sign-in"));
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(secret);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** A browser Clerk has not seen before also asks for an emailed code. */
export async function signInOnNewDevice(page: Page, email: string, secret = password, sub = "app") {
  await signIn(page, email, secret, sub);
  await expect(page.getByText("This device is new to us")).toBeVisible();
  await page.getByLabel("Code from the email").fill(emailCode);
  await page.getByRole("button", { name: "Continue" }).click();
}

export const photo = (color: string) => sharp({ create: { width: 600, height: 700, channels: 3, background: color } }).png().toBuffer();

/** A product on a table, for the photo studio to find. */
export const jarPhoto = () =>
  sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="#d8d2c4"/><rect x="260" y="330" width="280" height="420" rx="40" fill="#b3123c"/><rect x="290" y="260" width="220" height="90" rx="16" fill="#1d1d2b"/></svg>')).png().toBuffer();

/** Bigger than any upload the host accepts, like a photo straight from a good phone camera. */
export async function phonePhoto() {
  const [width, height] = [2600, 2000];
  const noise = Buffer.from(Uint8Array.from({ length: width * height * 3 }, () => Math.random() * 256));
  const buffer = await sharp(noise, { raw: { width, height, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();
  if (buffer.length < 5 * 1024 * 1024) throw new Error("The test photo is too small to test anything");
  return { name: "phone.jpg", mimeType: "image/jpeg", buffer };
}

/** Uses the button, as a person would. It works only once the page is ready. */
export async function chooseLogo(page: Page, file: { name: string; mimeType: string; buffer: Buffer }) {
  await expect(async () => {
    const [chooser] = await Promise.all([page.waitForEvent("filechooser", { timeout: 1_000 }), page.getByRole("button", { name: /logo$/ }).click()]);
    await chooser.setFiles(file);
  }).toPass({ timeout: 15_000 });
}

/** Goes from a confirmed account to an open shop. Returns the shop's id. */
export async function openShop(page: Page, o: { name: string; slug: string; /** Goods. */ category?: string; /** What a service shop does most. */ service?: string; /** How customers get it, for a trade èki does not know. */ how?: RegExp; minutes?: string; /** What a package needs besides its price. */ pack?: { days: string; minutes: string; photos: string }; template: string; product: string; price: string }) {
  await page.getByRole("radio", { name: o.service ? /^I offer a service/ : /^I sell goods/ }).check();
  await page.getByLabel(/^What do you (sell|do)\?$/).fill((o.service ?? o.category)!);
  if (o.how) await page.getByRole("radio", { name: o.how }).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Shop name").fill(o.name);
  await page.getByLabel("Phone or WhatsApp").fill("0803 123 4567");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Your shop's address").fill(o.slug);
  await expect(page.getByText("This address is free.")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  const more = page.getByText("See more from the design vault");
  await expect(page.getByText("Market", { exact: true })).toBeVisible();
  if (!(await page.getByText(o.template, { exact: true }).isVisible())) await more.click();
  await page.getByText(o.template, { exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await chooseLogo(page, { name: "logo.png", mimeType: "image/png", buffer: await photo("#0B7043") });
  await expect(page.getByText("We picked this colour from it.")).toBeVisible();
  await expect(page.getByLabel("Your colour")).toHaveValue("#0b7043");
  await page.getByLabel("Your caption").fill("Cut to fit in five days");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel(/^(Product name|Name of the service)$/).fill(o.product);
  await page.getByLabel(/^Price/).fill(o.price);
  if (o.pack) {
    await page.getByLabel("Ready in, days").fill(o.pack.days);
    await page.getByLabel("Session, in minutes").fill(o.pack.minutes);
    await page.getByRole("textbox", { name: "Finished pictures" }).fill(o.pack.photos);
  }
  if (o.minutes) await page.getByLabel(/^How long does it take/).fill(o.minutes);
  await page.getByLabel(/^Photo/).setInputFiles(await phonePhoto());
  await page.getByRole("button", { name: /^Add (product|service)$/ }).click();
  await expect(page.getByText(`Added ${o.product}`)).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Ready to open" })).toBeVisible();
  await page.getByRole("button", { name: "Open my shop" }).click();
  await expect(page.getByText("Your shop is open.")).toBeVisible();
  return /stores\/([0-9a-f-]{36})/.exec(page.url())![1]!;
}

/** Puts a shop on the market straight in the database. The journey through the administrator's pages is in shops.spec.ts. */
export async function putOnMarket(shop: string) {
  // Signs in as the site does and takes the administrator's role, because the table refuses even the database's owner.
  const at = new URL(process.env.DATABASE_URL!);
  at.username = "eki_app";
  at.password = process.env.APP_DB_PASSWORD!;
  const db = new pg.Client({ connectionString: at.href });
  await db.connect();
  try {
    await db.query("begin");
    await db.query("set local role eki_admin");
    await db.query("insert into market_listings (store_id, decided_at, approved) values ($1, now(), true)", [shop]);
    await db.query("commit");
  } finally { await db.end(); }
}

/** Makes a shop work for a whole day from this hour, so that a journey through its line passes at any hour. */
export async function neverCloses(shop: string) {
  const at = new URL(process.env.DATABASE_URL!);
  at.username = "eki_app";
  at.password = process.env.APP_DB_PASSWORD!;
  const db = new pg.Client({ connectionString: at.href });
  await db.connect();
  try {
    const hour = `${new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Africa/Lagos" }).format()}:00`;
    await db.query("begin");
    await db.query("set local role eki_tenant");
    await db.query("select set_config('app.store_id', $1, true)", [shop]);
    await db.query("update store_profiles set hours = $1 where store_id = $2", [JSON.stringify(Array(7).fill([hour, hour])), shop]);
    await db.query("commit");
  } finally { await db.end(); }
}

export const grantAdmin = (email: string) => execFileSync("node", ["scripts/grant-admin.mjs", email], { env: process.env });

export function totp(secret: string, at = Date.now()) {
  const bits = [...secret.replace(/=+$/, "")].map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const mac = createHmac("sha1", key).update(counter).digest();
  return ((mac.readUInt32BE(mac[19]! & 15) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
}

/** Sends a request straight to the server under any host name, with no browser or network proxy in between. */
export const send = (host: string, path: string, method = "GET", headers: Record<string, string> = {}, body = "") =>
  new Promise<{ status: number; text: string }>((resolve, reject) => {
    const request = http.request({ host: "127.0.0.1", port: 3100, path, method, headers: { host, "content-length": Buffer.byteLength(body), ...headers }, agent: false }, (response) => {
      let text = "";
      response.on("data", (part) => (text += part)).on("end", () => resolve({ status: response.statusCode!, text }));
    });
    request.on("error", reject).end(body);
  });

export const settle = (page: Page, text: string) => expect(page.getByText(text).first()).toBeVisible();
// A phone zooms out to fit a page that is too wide, so its own idea of its width proves nothing.
export const noSideways = async (page: Page, what: string) =>
  expect(await page.evaluate((width) => document.documentElement.scrollWidth - width, page.viewportSize()!.width), `${what} scrolls sideways`).toBeLessThanOrEqual(0);
