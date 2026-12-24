import { expect, test } from "@playwright/test";
import { grantAdmin, mailLink, openShop, password, photo, signIn, signUp, totp, unique, url } from "./helpers";

test("two people open shops, stay apart, and an administrator can suspend one", async ({ page: ada, browser }) => {
  test.setTimeout(90_000);
  const id = unique();
  const people = { ada: `ada-${id}@example.com`, bayo: `bayo-${id}@example.com` };
  const problems: string[] = [];
  ada.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  ada.on("pageerror", (e) => problems.push(e.message));

  // From the landing page to an open shop.
  await ada.goto(url(null));
  await ada.getByLabel("What is your shop called?").fill("Ada Fabrics");
  await expect(ada.getByText("ada-fabrics.localhost")).toBeVisible();
  await ada.getByRole("button", { name: "Open your shop" }).click();
  await expect(ada).toHaveURL(/app\.localhost.*shop=Ada/);
  await signUp(ada, "Ada Obi", people.ada, "Ada Fabrics");
  await signIn(ada, people.ada);
  await expect(ada.getByText("Confirm your email first.")).toBeVisible();
  await ada.goto(await mailLink(people.ada, /Confirm/));
  await expect(ada.getByRole("heading", { name: "What do you sell?" })).toBeVisible();
  const shopA = await openShop(ada, { name: "Ada Fabrics", slug: `ada-${id}`, category: "Fashion and clothing", template: "Atelier", product: "Ankara gown", price: "12,500" });
  expect(problems.filter((p) => !/40[13]/.test(p))).toEqual([]);

  const other = await browser.newContext();
  const bayo = await other.newPage();
  await signUp(bayo, "Bayo Ade", people.bayo);
  await bayo.goto(await mailLink(people.bayo, /Confirm/));
  const shopB = await openShop(bayo, { name: "Bayo Kitchen", slug: `bayo-${id}`, category: "Restaurant and food", template: "Counter", product: "Jollof rice", price: "3500" });

  // Each shop is its own site.
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(url(`ada-${id}`));
  await expect(visitor.getByRole("heading", { name: "Ankara gown" })).toBeVisible();
  await expect(visitor.getByText("₦12,500")).toBeVisible();
  await expect(visitor.getByText("Jollof rice")).toHaveCount(0);
  const photoPath = await visitor.getByRole("img", { name: "Ankara gown" }).first().getAttribute("src");
  expect((await visitor.goto(url(`ada-${id}`, photoPath!)))!.status()).toBe(200);
  expect((await visitor.goto(url(`bayo-${id}`, photoPath!)))!.status()).toBe(404);
  await visitor.goto(url(`bayo-${id}`));
  await expect(visitor.getByRole("heading", { name: "Jollof rice" })).toBeVisible();

  // Bayo tries every page of Ada's shop.
  for (const path of ["", "/setup/1", "/setup/2", "/setup/3", "/setup/4", "/setup/5", "/products", "/preview", `/media/${photoPath!.split("/").pop()}`])
    expect((await bayo.goto(url("app", `/stores/${shopA}${path}`)))!.status(), path).toBe(404);

  // Bayo replays a real save with Ada's shop id put in place of his own.
  await bayo.goto(url("app", `/stores/${shopB}/setup/2`));
  let tampered = 0;
  await bayo.route("**/*", async (route) => {
    const request = route.request();
    if (request.method() !== "POST") return route.fallback();
    const body = request.postDataBuffer()!.toString("latin1");
    if (body.includes(shopB)) tampered++;
    await route.continue({ url: request.url().replace(shopB, shopA), postData: Buffer.from(body.replaceAll(shopB, shopA), "latin1") });
  });
  await bayo.getByLabel("Shop name").fill("Hacked");
  await bayo.getByRole("button", { name: "Save changes" }).click();
  await expect.poll(() => tampered).toBeGreaterThan(0);
  await bayo.waitForTimeout(500);
  await bayo.unroute("**/*");
  await visitor.goto(url(`ada-${id}`));
  await expect(visitor).toHaveTitle("Ada Fabrics");

  // Changing address keeps the old one working.
  await ada.goto(url("app", `/stores/${shopA}/setup/3`));
  await ada.getByLabel("Your shop's address").fill(`bayo-${id}`);
  await expect(ada.getByText("That address is taken.")).toBeVisible();
  await ada.getByLabel("Your shop's address").fill(`new-${id}`);
  await ada.getByRole("button", { name: "Save changes" }).click();
  await expect(ada.getByText("Saved")).toBeVisible();
  await visitor.goto(url(`ada-${id}`));
  await expect(visitor).toHaveURL(url(`new-${id}`));

  // Administration: closed to others, needs two-step sign-in, can suspend.
  const office = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, isMobile: false })).newPage();
  await signIn(office, people.ada, password, "admin");
  await expect(office.getByRole("heading", { name: "Nothing here" })).toBeVisible();
  expect((await office.goto(url("admin", "/shops")))!.status()).toBe(404);
  grantAdmin(people.bayo);
  const desk = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, isMobile: false })).newPage();
  await signIn(desk, people.bayo, password, "admin");
  await expect(desk.getByRole("heading", { name: "Turn on two-step sign-in" })).toBeVisible();
  await desk.goto(url("admin", "/shops"));
  await expect(desk).toHaveURL(/two-step/);
  await desk.getByLabel("Your password").fill(password);
  await desk.getByRole("button", { name: "Continue" }).click();
  const secret = await desk.getByTestId("totp-key").innerText();
  await desk.getByLabel("Code from the app").fill(totp(secret));
  await desk.getByRole("button", { name: "Turn on" }).click();
  await expect(desk.getByRole("heading", { name: "Today on EKI" })).toBeVisible();
  await desk.goto(url("admin", `/shops?q=new-${id}`));
  await desk.getByRole("link", { name: "Ada Fabrics" }).click();
  await desk.getByLabel("Why are you suspending it?").fill("Reported for fake goods");
  await desk.getByRole("button", { name: "Suspend shop" }).click();
  await expect(desk.getByText("Shop suspended")).toBeVisible();
  expect((await visitor.goto(url(`new-${id}`)))!.status()).toBe(404);
  await ada.goto(url("app", `/stores/${shopA}`));
  await expect(ada.getByText("Reported for fake goods")).toBeVisible();
  await desk.getByLabel("Why are you reinstating it?").fill("Checked the goods");
  await desk.getByRole("button", { name: "Reinstate shop" }).click();
  await expect(desk.getByText("Shop reinstated")).toBeVisible();
  expect((await visitor.goto(url(`new-${id}`)))!.status()).toBe(200);

  // Signing in again as an administrator asks for the code.
  const again = await (await browser.newContext()).newPage();
  await signIn(again, people.bayo, password, "admin");
  await expect(again.getByLabel("Code from your authenticator app")).toBeVisible();
  await again.goto(url("admin", "/shops"));
  await expect(again).toHaveURL(/sign-in/);
});

test("sign-in rules and password reset", async ({ page }) => {
  const email = `chi-${unique()}@example.com`;
  await signUp(page, "Chi", email);
  await page.goto(await mailLink(email, /Confirm/));
  await expect(page.getByRole("heading", { name: "What do you sell?" })).toBeVisible();
  await page.context().clearCookies();
  await page.goto(url("app", "/new"));
  await expect(page).toHaveURL(/sign-in/);
  await signIn(page, email, "wrong password here");
  await expect(page.getByText("do not match an account")).toBeVisible();
  await page.getByRole("link", { name: "Forgot password" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText("a reset link is on its way")).toBeVisible();
  const link = await mailLink(email, /Reset/);
  await page.goto(link);
  await page.getByLabel("New password").fill("a different sentence");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByText("Password saved.")).toBeVisible();
  await signIn(page, email);
  await expect(page.getByText("do not match an account")).toBeVisible();
  await signIn(page, email, "a different sentence");
  await expect(page.getByRole("heading", { name: "What do you sell?" })).toBeVisible();
  await page.goto(link);
  await expect(page.getByText("This link has expired or was already used.")).toBeVisible();
});

test("setup saves progress and explains mistakes", async ({ page }) => {
  const email = `efe-${unique()}@example.com`;
  await signUp(page, "Efe", email);
  await page.goto(await mailLink(email, /Confirm/));
  await page.getByText("Cakes and bakery").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Shop name").fill("Efe Bakes");
  await page.getByLabel("What makes it worth visiting?").fill("Fresh every morning");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Add a phone number or an email")).toBeVisible();
  await expect(page.getByLabel("What makes it worth visiting?")).toHaveValue("Fresh every morning");
  await page.getByLabel("Phone or WhatsApp").fill("08031234567");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Your shop's address")).toHaveValue("efe-bakes");
  await page.getByLabel("Your shop's address").fill("admin");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "taken" })).toBeVisible();
  // Leave and come back.
  await page.goto(url("app"));
  await page.getByRole("link", { name: /Efe Bakes/ }).click();
  await expect(page.getByText("Step 3 of 7")).toBeVisible();
  await page.goto(page.url().replace("/3", "/7"));
  await expect(page).toHaveURL(/setup\/3/);
  await page.goto(page.url().replace("/3", "/5"));
  await expect(page).toHaveURL(/setup\/3/);
  // A file that only claims to be a photo.
  await page.getByLabel("Your shop's address").fill(`efe-${unique()}`);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Step 4 of 7")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Logo file").setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("<script>alert(1)</script>") });
  await expect(page.getByText("could not be read as a photo")).toBeVisible();
  await page.getByLabel("Logo file").setInputFiles({ name: "x.png", mimeType: "image/png", buffer: await photo("#808080") });
  await expect(page.getByText("Logo saved.")).toBeVisible();
});

test("surfaces do not mix", async ({ page }) => {
  for (const [sub, path] of [[null, "/app"], [null, "/admin/shops"], [null, "/sign-in"], ["app", "/shops"], ["app", "/admin"], ["admin", "/new"], ["admin", "/sign-up"], ["nobody-here", "/"], [null, "/api/auth/get-session"], ["nobody-here", "/api/auth/get-session"]] as const)
    expect((await page.goto(url(sub, path)))!.status(), `${sub} ${path}`).toBe(404);
  const response = await page.goto(url(null));
  expect(response!.headers()["content-security-policy"]).toMatch(/script-src 'self' 'nonce-.+frame-ancestors 'none'/);
  const blocked = await page.evaluate(async () => (await fetch("/api/auth/sign-up/email", { method: "POST" })).status);
  expect(blocked).toBe(404);
});
