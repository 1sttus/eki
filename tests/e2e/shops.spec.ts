import { expect, test } from "@playwright/test";
import { address, chooseLogo, confirmEmail, emailCode, grantAdmin, openShop, password, photo, signIn, signInOnNewDevice, signUp, totp, unique, url } from "./helpers";

test("two people open shops, stay apart, and an administrator can suspend one", async ({ page: ada, browser }) => {
  test.setTimeout(180_000);
  const id = unique();
  const people = { ada: address("ada"), bayo: address("bayo") };
  const problems: string[] = [];
  // Clerk's fraud check comes from its own host, and sign-in works without it when a network blocks that.
  ada.on("console", (m) => m.type() === "error" && !m.location().url.includes(".protect.clerk.com/") && problems.push(m.text()));
  ada.on("pageerror", (e) => problems.push(e.message));

  // From the landing page to an open shop.
  await ada.goto(url(null));
  await ada.getByLabel("What is your shop called?").fill("Ada Fabrics");
  await expect(ada.getByText("ada-fabrics.localhost")).toBeVisible();
  await ada.getByRole("button", { name: "Open your shop" }).click();
  await expect(ada).toHaveURL(/app\.localhost.*shop=Ada/);
  await signUp(ada, "Ada Obi", people.ada, "Ada Fabrics");
  // Without the code there is no account, and a refresh does not lose the place.
  await ada.goto(url("app", "/new"));
  await expect(ada).toHaveURL(/sign-in/);
  await ada.goto(url("app", "/sign-up?shop=Ada%20Fabrics"));
  await expect(ada.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await ada.getByLabel("Code from the email").fill("000000");
  await ada.getByRole("button", { name: "Confirm email" }).click();
  await expect(ada.getByText("That code is not right.")).toBeVisible();
  await confirmEmail(ada);
  await expect(ada.getByText("Welcome, Ada.")).toBeVisible();
  const shopA = await openShop(ada, { name: "Ada Fabrics", slug: `ada-${id}`, category: "Fashion and clothing", template: "Atelier", product: "Ankara gown", price: "12,500" });
  expect(problems.filter((p) => !/status of 4\d\d/.test(p))).toEqual([]);

  const other = await browser.newContext();
  const bayo = await other.newPage();
  await signUp(bayo, "Bayo Ade", people.bayo);
  await confirmEmail(bayo);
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
    if (request.method() !== "POST" || !request.url().startsWith(url("app"))) return route.fallback();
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

  // Every design shows the same shop, and an order opens WhatsApp with the product and price written in.
  for (const design of ["Glow", "Lounge", "Gallery", "Atelier"]) {
    await ada.goto(url("app", `/stores/${shopA}/setup/4`));
    await ada.getByText(design, { exact: true }).click();
    await ada.getByRole("button", { name: "Save changes" }).click();
    await expect(ada.getByText("Saved")).toBeVisible();
    await visitor.goto(url(`new-${id}`));
    await expect(visitor.getByRole("heading", { name: "Ankara gown" })).toBeVisible();
    await expect(visitor.getByText("₦12,500").first()).toBeVisible();
    if (design === "Atelier") continue;
    const order = new URL((await visitor.getByRole("link", { name: "Order Ankara gown" }).getAttribute("href"))!);
    expect(order.origin + order.pathname, design).toBe("https://wa.me/2348031234567");
    expect(order.searchParams.get("text")).toBe("Hello Ada Fabrics, I would like to order: Ankara gown (₦12,500).");
    expect(await visitor.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${design} scrolls sideways`).toBeLessThanOrEqual(0);
  }

  // Administration: closed to others, needs two-step sign-in, can suspend.
  const office = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, isMobile: false })).newPage();
  await signInOnNewDevice(office, people.ada, password, "admin");
  await expect(office.getByRole("heading", { name: "Nothing here" })).toBeVisible();
  expect((await office.goto(url("admin", "/shops")))!.status()).toBe(404);
  grantAdmin(people.bayo);
  const desk = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, isMobile: false })).newPage();
  await signInOnNewDevice(desk, people.bayo, password, "admin");
  await expect(desk.getByRole("heading", { name: "Turn on two-step sign-in" })).toBeVisible();
  await desk.goto(url("admin", "/shops"));
  await expect(desk).toHaveURL(/two-step/);
  await desk.getByRole("button", { name: "Set up my phone" }).click();
  const secret = await desk.getByTestId("totp-key").innerText();
  const backup = await desk.getByTestId("backup-codes").locator("li").first().innerText();
  await desk.getByLabel("Code from your authenticator app").fill(totp(secret));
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
  await signInOnNewDevice(again, people.bayo, password, "admin");
  await expect(again.getByRole("heading", { name: "Enter your code" })).toBeVisible();
  await again.goto(url("admin", "/shops"));
  await expect(again).toHaveURL(/two-step/);
  await again.getByLabel("Code from your authenticator app").fill("nonsense");
  await again.getByRole("button", { name: "Continue" }).click();
  await expect(again.getByText("That code is not right.")).toBeVisible();
  await again.getByLabel("Code from your authenticator app").fill(backup);
  await again.getByRole("button", { name: "Continue" }).click();
  await expect(again.getByRole("heading", { name: "Today on EKI" })).toBeVisible();
  // A session from the app address, copied to the admin address, is refused.
  const thief = await browser.newContext();
  const stolen = (await other.cookies(url("app"))).filter((c) => c.name.startsWith("__session"));
  expect(stolen.length).toBeGreaterThan(0);
  await thief.addCookies(stolen.map((c) => ({ ...c, domain: "admin.localhost" })));
  const page = await thief.newPage();
  await page.goto(url("admin", "/shops"));
  await expect(page).toHaveURL(/sign-in/);
});

test("sign-in rules and password reset", async ({ page, browser }) => {
  const email = address("chi");
  await signUp(page, "Chi", email);
  await confirmEmail(page);
  await page.goto(url("app", "/new"));
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.goto(url("app", "/new"));
  await expect(page).toHaveURL(/sign-in/);
  // A wrong password and an unknown email read the same.
  await signIn(page, email, "wrong password here");
  await expect(page.getByText("do not match an account")).toBeVisible();
  await signIn(page, address("nobody"));
  await expect(page.getByText("do not match an account")).toBeVisible();
  // The email is taken.
  await page.goto(url("app", "/sign-up"));
  await page.getByLabel("Your name").fill("Copy");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Phone number").fill("08031234567");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("already has an account")).toBeVisible();

  const reset = async (to: string) => {
    await page.goto(url("app", "/forgot-password"));
    await page.getByLabel("Email").fill(to);
    await page.getByRole("button", { name: "Send reset code" }).click();
    await expect(page.getByText("a code is on its way")).toBeVisible();
    await page.getByLabel("Code from the email").fill(emailCode);
  };
  await reset(address("nobody"));
  await reset(email);
  const changed = `${password} new`;
  await page.getByLabel("New password").fill("password1234");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByText("data breach")).toBeVisible();
  await page.getByLabel("New password").fill(changed);
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByRole("heading", { name: "What do you sell?" })).toBeVisible();

  const elsewhere = await (await browser.newContext()).newPage();
  await signIn(elsewhere, email);
  await expect(elsewhere.getByText("do not match an account")).toBeVisible();
  await signInOnNewDevice(elsewhere, email, changed);
  await expect(elsewhere.getByRole("heading", { name: "What do you sell?" })).toBeVisible();
});

test("setup saves progress and explains mistakes", async ({ page }) => {
  const email = address("efe");
  await signUp(page, "Efe", email);
  await confirmEmail(page);
  await page.getByText("Cakes and bakery").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Shop name").fill("Efe Bakes");
  await page.getByLabel("What makes it worth visiting?").fill("Fresh every morning");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Add a phone number or an email")).toBeVisible();
  await expect(page.getByLabel("What makes it worth visiting?")).toHaveValue("Fresh every morning");
  await page.getByLabel("Phone or WhatsApp").fill("08031234567");
  let reloads = 0;
  page.on("request", (r) => r.isNavigationRequest() && r.frame() === page.mainFrame() && reloads++);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Your shop's address")).toHaveValue("efe-bakes");
  expect(reloads, "saving a step must not reload the whole page").toBe(0);
  await page.getByLabel("Your shop's address").fill("admin");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "taken" })).toBeVisible();
  // Leave and come back.
  await page.goto(url("app"));
  await page.getByRole("link", { name: /Efe Bakes/ }).click();
  await expect(page.getByText("Step 3 of 7")).toBeVisible();
  await page.goto(page.url().replace("setup/3", "setup/7"));
  await expect(page).toHaveURL(/setup\/3/);
  await page.goto(page.url().replace("setup/3", "setup/5"));
  await expect(page).toHaveURL(/setup\/3/);
  // A file that only claims to be a photo.
  await page.getByLabel("Your shop's address").fill(`efe-${unique()}`);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Step 4 of 7")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await chooseLogo(page, { name: "x.png", mimeType: "image/png", buffer: Buffer.from("<script>alert(1)</script>") });
  await expect(page.getByText("could not be read as a photo")).toBeVisible();
  await chooseLogo(page, { name: "x.png", mimeType: "image/png", buffer: await photo("#808080") });
  await expect(page.getByText("Logo saved.")).toBeVisible();
});

test("surfaces do not mix", async ({ page }) => {
  for (const [sub, path] of [[null, "/app"], [null, "/admin/shops"], [null, "/sign-in"], ["app", "/shops"], ["app", "/admin"], ["admin", "/new"], ["admin", "/sign-up"], ["nobody-here", "/"], [null, "/api/auth/get-session"], ["nobody-here", "/api/auth/get-session"]] as const)
    expect((await page.goto(url(sub, path)))!.status(), `${sub} ${path}`).toBe(404);
  const response = await page.goto(url(null));
  expect(response!.headers()["content-security-policy"]).toMatch(/script-src 'self' 'nonce-.+frame-ancestors 'none'/);
  expect(response!.headers()["content-security-policy"]).not.toMatch(/connect-src|frame-src|worker-src/);
});
