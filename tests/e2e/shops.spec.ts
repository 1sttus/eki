import { expect, test, type Page } from "@playwright/test";
import { address, chooseLogo, confirmEmail, emailCode, grantAdmin, jarPhoto, openShop, own, password, photo, send, shopAt, signIn, signInOnNewDevice, signUp, totp, unique, url, noSideways, settle } from "./helpers";

/** Opens the vault and tries a design, as a person would. A tap that lands before the page is ready does nothing, so it tries again. */
async function pickDesign(page: Page, name: string) {
  const vault = page.getByRole("dialog", { name: "Design vault" });
  await expect(async () => {
    await page.getByRole("button", { name: "Open the design vault" }).click({ timeout: 2000 });
    await expect(vault).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await vault.getByRole("button", { name: `Try ${name}`, exact: true }).click();
  await expect(vault).toBeHidden();
}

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
  await ada.getByRole("link", { name: "Sell on èki" }).first().click();
  await expect(ada).toHaveURL(/\/sell$/);
  await ada.getByLabel("What is your shop called?").fill("Ada Fabrics");
  await expect(ada.getByText(own ? "ada-fabrics.localhost" : "localhost/shop/ada-fabrics")).toBeVisible();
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
  for (const path of ["", "/setup/1", "/setup/2", "/setup/3", "/setup/4", "/setup/5", "/orders", "/orders/new", "/products", "/products/import", "/stock", "/customers", "/discounts", "/team", "/settings", "/export/orders", "/export/customers", "/design", "/preview", "/preview/shop", `/media/${photoPath!.split("/").pop()}`])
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
  await expect(ada.getByText("That address is already used.")).toBeVisible();
  await ada.getByLabel("Your shop's address").fill(`new-${id}`);
  await ada.getByRole("button", { name: "Save changes" }).click();
  await expect(ada.getByText("Saved")).toBeVisible();
  await visitor.goto(url(`ada-${id}`));
  await expect(visitor).toHaveURL(shopAt(`new-${id}`));
  await visitor.goto(url(null, `/shop/ada-${id}`));
  await expect(visitor).toHaveURL(shopAt(`new-${id}`));

  // Every design shows the same shop.
  for (const design of ["Market", "Glow", "Lounge", "Gallery", "Counter", "Aisle", "Runway", "Oven", "Grill", "Harvest", "Signal", "Remedy", "Locket", "Depot", "Parlour"]) {
    await ada.goto(url("app", `/stores/${shopA}/design`));
    await pickDesign(ada, design);
    await ada.getByRole("button", { name: "Save changes" }).click();
    await expect(ada.getByText("Saved. Your shop is updated.")).toBeVisible();
    await visitor.goto(url(`new-${id}`));
    await expect(visitor.getByRole("heading", { name: "Ankara gown" }).or(visitor.getByRole("link", { name: "Ankara gown" })).first()).toBeVisible();
    await expect(visitor.getByText("₦12,500").first()).toBeVisible();
    expect(await visitor.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${design} scrolls sideways`).toBeLessThanOrEqual(0);
  }

  // Open, but not on the market until èki approves it.
  const onMarket = async () => { await visitor.goto(url(null, `/find?q=${encodeURIComponent(`gown new-${id}`)}`)); return visitor.locator("main h3 a", { hasText: "Ankara gown" }).evaluateAll((links, slug) => links.filter((a) => (a as HTMLAnchorElement).href.includes(slug)).length, `new-${id}`); };
  expect(await onMarket()).toBe(0);
  await ada.goto(url("app", `/stores/${shopA}`));
  await ada.getByRole("button", { name: "Ask for a place" }).click();
  await expect(ada.getByRole("heading", { name: "èki has your request" })).toBeVisible();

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
  await expect(desk.getByRole("heading", { name: "Today on èki" })).toBeVisible();
  await desk.goto(url("admin", `/shops?q=new-${id}`));
  await desk.getByRole("link", { name: "Ada Fabrics" }).click();
  // Approving needs a day and how it was paid. Then the goods are on the market, until they are taken off.
  await expect(desk.getByText("Waiting for you")).toBeVisible();
  await desk.getByLabel("Subscription paid until").fill("2020-01-01");
  await desk.getByLabel("How it was paid").fill("Bank transfer 1234");
  await desk.getByRole("button", { name: "Approve for the market" }).click();
  await expect(desk.getByText("Choose the last day the subscription covers")).toBeVisible();
  await desk.getByLabel("Subscription paid until").fill(`${new Date().getFullYear() + 1}-06-30`);
  await desk.getByRole("button", { name: "Approve for the market" }).click();
  await expect(desk.getByText("This shop is on the market.")).toBeVisible();
  expect(await onMarket()).toBe(1);
  await ada.reload();
  await expect(ada.getByRole("heading", { name: "You are on the èki market" })).toBeVisible();
  await expect(ada.getByText("Bank transfer 1234")).toHaveCount(0);
  await desk.getByLabel("Why are you taking it off the market?").fill("The photos are not yours");
  await desk.getByRole("button", { name: "Take off the market" }).click();
  await expect(desk.getByText("This shop is not on the market.")).toBeVisible();
  expect(await onMarket()).toBe(0);
  await ada.reload();
  await expect(ada.getByText("The photos are not yours")).toBeVisible();
  expect((await visitor.goto(url(`new-${id}`)))!.status()).toBe(200);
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

  // Payments and emails, both off here, and nothing pretends otherwise.
  await desk.goto(url("admin", "/payments"));
  await settle(desk, "Off. No key has been added, so shops cannot offer online payment.");
  await settle(desk, "Off. No key has been added, so no order emails go out.");
  await expect(desk.getByRole("button", { name: /test/i })).toHaveCount(0);
  await noSideways(desk, "payments");

  // The vault: a new design is hidden until it is published, then sellers can wear it.
  await desk.goto(url("admin", "/designs"));
  await desk.getByRole("link", { name: "Add a design" }).click();
  await desk.getByLabel("Name", { exact: true }).fill(`Fair ${id}`);
  await desk.getByLabel("What sellers read about it").fill("Warm and round, for shops that sell cloth.");
  await desk.getByLabel("Layout").selectOption("glow");
  await desk.getByLabel("Letters").selectOption("friendly");
  await desk.getByLabel("Fashion and clothing").check();
  await expect(desk.frameLocator('iframe[title="How it looks"]').getByRole("heading", { level: 1 })).toBeVisible();
  await desk.getByRole("button", { name: "Add to the vault" }).click();
  await expect(desk.getByText("Added. Sellers cannot see it until you publish it.")).toBeVisible();
  await ada.goto(url("app", `/stores/${shopA}/design?vault=1`));
  await expect(ada.getByRole("button", { name: "Try Market", exact: true })).toBeVisible();
  await expect(ada.getByRole("button", { name: `Try Fair ${id}` })).toHaveCount(0);
  await desk.getByLabel(/^Published/).check();
  await desk.getByRole("button", { name: "Save design" }).click();
  await expect(desk.getByText("Saved. Sellers can choose it now.")).toBeVisible();
  await ada.goto(url("app", `/stores/${shopA}/design`));
  await pickDesign(ada, `Fair ${id}`);
  await ada.getByRole("button", { name: "Save changes" }).click();
  await expect(ada.getByText("Saved. Your shop is updated.")).toBeVisible();
  await visitor.goto(url(`new-${id}`));
  await expect(visitor.getByText("₦12,500").first()).toBeVisible();
  // Taken out again, it stays on the shop that wears it.
  await desk.getByLabel(/^Published/).uncheck();
  await desk.getByRole("button", { name: "Save design" }).click();
  await expect(desk.getByText("Saved. Sellers cannot see it until you publish it.")).toBeVisible();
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
  await expect(again.getByRole("heading", { name: "Today on èki" })).toBeVisible();
  // A session from the app address, copied to the admin address, is refused.
  const thief = await browser.newContext();
  const stolen = (await other.cookies(url("app"))).filter((c) => c.name.startsWith("__session"));
  expect(stolen.length).toBeGreaterThan(0);
  await thief.addCookies(stolen.map((c) => ({ ...c, domain: "admin.localhost" })));
  const page = await thief.newPage();
  await page.goto(url("admin", "/shops"));
  await expect(page).toHaveURL(/sign-in/);
});

test("a seller improves a photo, designs the shop, and a customer sends an order", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const id = unique();
  const email = address("ife");
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && !m.location().url.includes(".protect.clerk.com/") && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  await signUp(page, "Ife", email);
  await confirmEmail(page);
  const shop = await openShop(page, { name: "Ife Skin", slug: `ife-${id}`, category: "Beauty and cosmetics", template: "Aisle", product: "Shea cream", price: "9000" });

  // With goods of her own there are no samples. A second product has a mistake in it first.
  await page.goto(url("app", `/stores/${shop}/products`));
  await page.getByLabel("Product name").fill("Honey serum");
  await page.getByLabel(/^Price/).fill("12000");
  await page.getByLabel(/^Old price/).fill("10000");
  await page.getByLabel(/^Section/).fill("Face");
  await page.getByLabel(/^How many/).fill("2");
  await page.getByLabel(/^Photo/).setInputFiles({ name: "jar.png", mimeType: "image/png", buffer: await jarPhoto() });
  await page.getByRole("button", { name: "Add product" }).click();
  await expect(page.getByText("The old price must be higher")).toBeVisible();
  await page.getByLabel(/^Old price/).fill("16000");
  await page.getByLabel(/^Photo/).setInputFiles({ name: "jar.png", mimeType: "image/png", buffer: await jarPhoto() });
  await page.getByRole("button", { name: "Add product" }).click();

  // The studio cuts the product out, shows it in a scene and keeps the choice.
  await page.getByRole("link", { name: "Give its photo a studio look" }).click();
  await expect(page.getByText("Choose a background")).toBeVisible({ timeout: 40_000 });
  await page.locator('input[value="stone"]').check({ force: true });
  const shown = page.getByRole("img", { name: "Honey serum, Stone" });
  await expect.poll(() => shown.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(720);
  const studio = new URL((await shown.getAttribute("src"))!, page.url()).href;
  await page.getByRole("button", { name: "Use this photo" }).click();
  await expect(page.getByRole("heading", { name: "Photos" })).toBeVisible();
  // It cannot be started from another site, and strangers cannot look in.
  const { pathname, host } = new URL(studio);
  const cookie = (await page.context().cookies(studio)).map((c) => `${c.name}=${c.value}`).join("; ");
  const start = (origin: string) => send(host, pathname, "POST", { origin, cookie });
  expect((await start("https://evil.example")).status).toBe(403);
  // The same request from èki's own page is not turned away, so it is the address that made the difference.
  expect((await start(new URL(studio).origin)).status).not.toBe(403);
  const visitor = await (await browser.newContext()).newPage();
  expect((await visitor.goto(studio))!.status()).toBe(404);
  // More photos: add one, put it first, then take it away.
  await page.getByLabel("Add a photo").setInputFiles({ name: "b.png", mimeType: "image/png", buffer: await photo("#0B7043") });
  await page.getByRole("button", { name: "Show photo 2 first" }).click();
  await expect(page.getByRole("button", { name: "Show photo 2 first" })).toBeEnabled();
  await page.getByRole("button", { name: "Remove photo 1" }).click();
  await expect(page.getByRole("img", { name: "Honey serum, photo 2" })).toHaveCount(0);

  // The preview follows the editor before anything is saved.
  await page.goto(url("app", `/stores/${shop}/design`));
  await pickDesign(page, "Glow");
  // On a phone, choosing one shows the shop in it. The words are a tap back.
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Caption").fill("Skin that drinks up the morning");
  await page.getByLabel("Delivery").fill("Lagos in two days, ₦2,500.");
  await page.getByLabel("Store picture file").setInputFiles({ name: "c.png", mimeType: "image/png", buffer: await photo("#C2185B") });
  await expect(page.getByAltText("Your store picture")).toBeVisible();
  await page.getByRole("button", { name: "See my shop" }).click();
  const frame = page.frameLocator('iframe[title="Your shop"]');
  await expect(frame.getByRole("heading", { name: "Skin that drinks up the morning" })).toBeVisible();
  await visitor.goto(url(`ife-${id}`));
  await expect(visitor.getByText("Skin that drinks up the morning")).toHaveCount(0);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved. Your shop is updated.")).toBeVisible();
  expect(problems.filter((p) => !/status of 4\d\d/.test(p))).toEqual([]);

  // The store picture can also be changed from the shop's first page. Without one the default shows, and a file that is no photo changes nothing.
  const room = url("app", `/stores/${shop}`), pick = (name: string, buffer: Buffer) => page.getByLabel("Store picture file").setInputFiles({ name, mimeType: "image/png", buffer });
  await page.goto(room);
  await expect(page.getByAltText("Your store picture")).toBeVisible();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByText("The default picture is back.")).toBeVisible();
  await expect(page.getByAltText("Your store picture")).toHaveCount(0);
  await pick("bad.png", Buffer.from("not a photo"));
  await expect(page.getByText("could not be read as a photo")).toBeVisible();
  await pick("front.png", await photo("#1F6FB2"));
  await expect(page.getByText("Your store picture is saved.")).toBeVisible();
  await page.goto(room);
  const mine = await page.getByAltText("Your store picture").getAttribute("src");
  expect((await visitor.goto(url(`ife-${id}`, `/media/${mine!.split("/").pop()}`)))!.status()).toBe(200);

  // A customer searches, opens the product, fills a bag and sends it.
  await visitor.goto(url(`ife-${id}`));
  await expect(visitor.getByRole("heading", { name: "Skin that drinks up the morning" })).toBeVisible();
  await visitor.getByRole("link", { name: "Search" }).click();
  await visitor.getByRole("searchbox").fill("HONEY");
  await visitor.getByRole("searchbox").press("Enter");
  await expect(visitor.getByText("1 product", { exact: true })).toBeVisible();
  await visitor.getByRole("link", { name: "Honey serum" }).click();
  await expect(visitor.getByText("25% off").first()).toBeVisible();
  await expect(visitor.getByText("Only 2 left")).toBeVisible();
  await expect(visitor.getByText("Lagos in two days").first()).toBeVisible();
  const facts = JSON.parse((await visitor.locator('script[type="application/ld+json"]').textContent())!);
  expect(facts.offers).toMatchObject({ price: "12000.00", priceCurrency: "NGN" });
  await visitor.getByRole("button", { name: "One more", exact: true }).click();
  await expect(visitor.getByRole("button", { name: "One more", exact: true })).toBeDisabled();
  await visitor.getByRole("button", { name: /^Add to cart/ }).click();
  await expect(visitor.getByRole("heading", { name: "Your cart (2)" })).toBeVisible();
  await expect(visitor.getByRole("button", { name: "One more Honey serum" })).toBeDisabled();
  // A new shop has set nothing up, and still takes orders both ways.
  await expect(visitor.getByRole("dialog").getByRole("link", { name: "Check out" })).toHaveAttribute("href", /\/buy\/ife-/);
  const order = new URL((await visitor.getByRole("dialog").getByRole("link", { name: "Order on WhatsApp" }).getAttribute("href"))!);
  expect(order.origin + order.pathname).toBe("https://wa.me/2348031234567");
  expect(order.searchParams.get("text")).toBe("Hello Ife Skin, I would like to order:\n2 x Honey serum (₦24,000)\nTotal: ₦24,000");
  await visitor.reload();
  await visitor.getByRole("button", { name: "Cart, 2 items" }).click();
  await visitor.getByRole("button", { name: "Remove Honey serum" }).click();
  await expect(visitor.getByText("Nothing in here yet.")).toBeVisible();
  expect((await visitor.goto(url(`ife-${id}`, "/products/gone-00000000")))!.status()).toBe(404);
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
  // Someone with no shop is here to buy, so signing in opens the market. Their orders are one tap away.
  await expect(page).toHaveURL(url(null, "/market"));
  await expect(page.getByRole("link", { name: "Cart, 0 items" })).toBeVisible();
  // On eki.space the app tells the market that someone is signed in. Browsers do not share cookies between *.localhost
  // addresses, so this checks what the app sends and then hands it over, as a browser would.
  const told = async () => (await page.goto(url("app", "/account")))!.headerValue("set-cookie");
  expect(await told()).toMatch(/eki_in=1;.*Domain=localhost.*HttpOnly/i);
  await expect(page.getByRole("heading", { name: "Hello, Chi" })).toBeVisible();
  await page.context().addCookies([{ name: "eki_in", value: "1", url: url(null) }]);
  await page.goto(url(null));
  await expect(page.getByRole("link", { name: "Account", exact: true })).toHaveAttribute("href", url("app", "/account"));

  const elsewhere = await (await browser.newContext()).newPage();
  await signIn(elsewhere, email);
  await expect(elsewhere.getByText("do not match an account")).toBeVisible();
  await signInOnNewDevice(elsewhere, email, changed);
  await expect(elsewhere).toHaveURL(url(null, "/market"));
  await elsewhere.goto(url("app", "/account"));
  await elsewhere.getByRole("button", { name: "Sign out" }).click();
  await expect(elsewhere.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await elsewhere.goto(url(null));
  await expect(elsewhere.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
});

test("setup saves progress and explains mistakes", async ({ page }) => {
  const email = address("efe");
  await signUp(page, "Efe", email);
  await confirmEmail(page);
  await page.getByRole("radio", { name: /^I sell goods/ }).check();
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
  await expect(page.getByRole("alert").filter({ hasText: "already used" })).toBeVisible();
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
  for (const [sub, path] of [[null, "/app"], [null, "/admin/shops"], [null, "/sign-in"], ["app", "/shops"], [null, "/buy/x"], ["app", "/ask"], ["nobody-here", "/find"], ["app", "/admin"], ["admin", "/new"], ["admin", "/sign-up"], ["nobody-here", "/"], [null, "/api/auth/get-session"], [null, "/%5C"], ["app", "/sign-in%5C"], ["app", "/%5C"], ["nobody-here", "/api/auth/get-session"]] as const)
    expect((await page.goto(url(sub, path)))!.status(), `${sub} ${path}`).toBe(404);
  // Whichever of the two addresses the host makes the main one, the page opens and never bounces back.
  for (const sub of [null, "www"]) {
    const home = await page.goto(url(sub));
    expect([home!.status(), home!.request().redirectedFrom()], `${sub} home`).toEqual([200, null]);
  }
  // Every icon the page names can be fetched.
  await page.goto(url(null));
  const icons = await page.locator("link[rel*=icon]").evaluateAll((links) => links.map((l) => (l as HTMLLinkElement).href));
  expect(icons).toHaveLength(3);
  for (const icon of icons) expect((await page.request.get(icon)).headers()["content-type"], icon).toMatch(/^image\//);
  // Payment messages arrive at the app address, and an unsigned one is turned away.
  const to = (sub: string) => `${sub}.localhost:3100`;
  expect((await send(to("app"), "/hooks/check")).status).toBe(200);
  expect(await send(to("app"), "/hooks/paystack", "POST", {}, "{}")).toEqual({ status: 401, text: "Not signed" });
  expect((await send(to("nobody-here"), "/hooks/check")).status).toBe(404);
  const response = await page.goto(url(null));
  expect(response!.headers()["content-security-policy"]).toMatch(/script-src 'self' 'nonce-.+frame-ancestors 'none'/);
  expect(response!.headers()["content-security-policy"]).not.toMatch(/connect-src|frame-src|worker-src/);
});
