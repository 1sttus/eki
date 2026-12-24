import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";
import sharp from "sharp";

export const url = (sub: string | null, path = "/") => `http://${sub ? `${sub}.` : ""}localhost:3100${path}`;
export const password = "correct horse battery";
export const unique = () => Math.random().toString(36).slice(2, 9);

export async function mailLink(to: string, subject: RegExp) {
  let link = "";
  await expect.poll(async () => {
    for (const file of (await readdir(".mail/test").catch(() => [])).sort().reverse()) {
      if (!file.includes(to)) continue;
      const mail = JSON.parse(await readFile(`.mail/test/${file}`, "utf8"));
      if (subject.test(mail.subject)) return (link = mail.link.url);
    }
    return "";
  }).not.toBe("");
  return link;
}

export async function signUp(page: Page, name: string, email: string, shop = "") {
  await page.goto(url("app", `/sign-up${shop ? `?shop=${encodeURIComponent(shop)}` : ""}`));
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Phone number").fill("08031234567");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
}

export async function signIn(page: Page, email: string, secret = password, sub = "app") {
  await page.goto(url(sub, "/sign-in"));
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(secret);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export const photo = (color: string) => sharp({ create: { width: 600, height: 700, channels: 3, background: color } }).png().toBuffer();

/** Goes from a confirmed account to an open shop. Returns the shop's id. */
export async function openShop(page: Page, o: { name: string; slug: string; category: string; template: string; product: string; price: string }) {
  await page.getByText(o.category, { exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Shop name").fill(o.name);
  await page.getByLabel("Phone or WhatsApp").fill("0803 123 4567");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Your shop's address").fill(o.slug);
  await expect(page.getByText("This address is free.")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText(o.template, { exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Logo file").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: await photo("#0B7043") });
  await expect(page.getByText("We picked this colour from it.")).toBeVisible();
  await expect(page.getByLabel("Your colour")).toHaveValue("#0b7043");
  await page.getByLabel("Headline (optional)").fill("Cut to fit in five days");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Product name").fill(o.product);
  await page.getByLabel(/^Price/).fill(o.price);
  await page.getByLabel(/^Photo/).setInputFiles({ name: "p.png", mimeType: "image/png", buffer: await photo("#D98324") });
  await page.getByRole("button", { name: "Add product" }).click();
  await expect(page.getByText(`Added ${o.product}`)).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Ready to open" })).toBeVisible();
  await page.getByRole("button", { name: "Open my shop" }).click();
  await expect(page.getByText("Your shop is open.")).toBeVisible();
  return /stores\/([0-9a-f-]{36})/.exec(page.url())![1]!;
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
