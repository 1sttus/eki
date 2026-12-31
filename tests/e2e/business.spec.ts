import { expect, test, type Page } from "@playwright/test";
import { address, confirmEmail, openShop, putOnMarket, send, shopAt, signUp, unique, url, noSideways, settle } from "./helpers";


test("a shop takes an order, is paid by transfer, delivers, refunds and shares the work", async ({ page, browser }) => {
  test.setTimeout(200_000);
  const id = unique();
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && !m.location().url.includes(".protect.clerk.com/") && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  await signUp(page, "Nkem", address("nkem"));
  await confirmEmail(page);
  const shop = await openShop(page, { name: "Nkem Wears", slug: `nkem-${id}`, category: "Fashion and clothing", template: "Atelier", product: "Plain cap", price: "2000" });
  const base = `/stores/${shop}`;
  const go = (path: string) => page.goto(url("app", base + path));

  // A shirt in two sizes and two colours, one of them not made, and one size dearer.
  await go("/products");
  await page.getByLabel("Product name").fill("Adire shirt");
  await page.getByLabel(/^Price \(/).fill("10000");
  await page.getByRole("button", { name: "It comes in sizes" }).click();
  await page.getByLabel("What is there?").fill("Small, Large");
  await page.getByRole("button", { name: "Add another choice" }).click();
  await page.getByLabel("What is there?").nth(1).fill("Blue, Red");
  await page.getByRole("button", { name: "Leave out Small, Red" }).click();
  await page.getByLabel("Stock of Small, Blue").fill("1");
  await page.getByLabel("Stock of Large, Blue").fill("4");
  await page.getByLabel("Stock of Large, Red").fill("2");
  await page.getByLabel("Price of Large, Red (NGN)").fill("12000");
  await page.getByRole("button", { name: "Add product" }).click();
  await settle(page, "Added Adire shirt.");
  await settle(page, "7 in stock, 3 choices");
  // Opened again, it shows the same.
  await page.getByRole("link", { name: "Edit Adire shirt" }).click();
  await expect(page.getByLabel("Stock of Large, Red")).toHaveValue("2");
  await expect(page.getByRole("button", { name: "Add back Small, Red" })).toBeVisible();

  // Until there is a way to pay, the shop has no checkout.
  const buyer = await (await browser.newContext()).newPage();
  await buyer.goto(url(`nkem-${id}`, "/checkout"));
  await expect(buyer).toHaveURL(shopAt(`nkem-${id}`));
  await go("/settings");
  await page.getByLabel("Where do you deliver?").fill("Ikeja");
  await page.getByLabel(/^Delivery price/).fill("1500");
  await page.getByRole("button", { name: "Add area" }).click();
  await settle(page, "Added Ikeja");
  await page.getByLabel("Accept bank transfers").check();
  await page.getByRole("button", { name: "Save bank transfer" }).click();
  await settle(page, "Enter the bank's name.");
  await page.getByLabel("Bank", { exact: true }).fill("Test Bank");
  await page.getByLabel("Account number").fill("0123456789");
  await page.getByLabel("Name on the account").fill("Nkem Wears");
  await page.getByRole("button", { name: "Save bank transfer" }).click();
  await settle(page, "Saved");
  await page.getByLabel("Accept payment on delivery").check();
  await page.getByRole("button", { name: "Save pay on delivery" }).click();
  await expect(page.getByLabel("Accept payment on delivery")).toBeChecked();
  await noSideways(page, "settings");
  await go("/discounts");
  await page.getByLabel("Code").fill("welcome10");
  await page.getByLabel("How much?").fill("10");
  await page.getByRole("button", { name: "Make this code" }).click();
  await settle(page, "WELCOME10 is ready to use.");

  // The customer picks a size, uses the code and pays by transfer.
  // They find it on the marketplace, and shop at èki's own address.
  await putOnMarket(shop);
  await buyer.goto(url(null, `/find?q=adire+shirt`));
  await buyer.locator(`main a[href*="nkem-${id}"]`, { hasText: "Adire shirt" }).first().click();
  await expect(buyer).toHaveURL(new RegExp(shopAt(`nkem-${id}`, "/products/")));
  await expect(buyer.getByText("₦10,000").first()).toBeVisible();
  await buyer.getByRole("radio", { name: "Large" }).check();
  await buyer.getByRole("radio", { name: "Red" }).check();
  await expect(buyer.getByText("₦12,000").first()).toBeVisible();
  await buyer.getByRole("button", { name: /^Add to cart/ }).click();
  await expect(buyer.getByRole("link", { name: "Check out" })).toBeVisible();
  // The market counts it too, adds a second thing with one tap, and keeps both on its cart page.
  await buyer.goto(url(null, "/find?q=plain+cap&sort=new"));
  await expect(buyer.getByRole("link", { name: "Cart, 1 item" })).toBeVisible();
  await buyer.locator("main article", { has: buyer.locator(`a[href*="nkem-${id}"]`) }).getByRole("button", { name: "Add Plain cap to cart" }).click();
  await buyer.getByRole("link", { name: "Cart, 2 items" }).click();
  await expect(buyer.getByRole("heading", { name: "Your cart" })).toBeVisible();
  await expect(buyer.getByText("Large, Red")).toBeVisible();
  await expect(buyer.getByText("₦14,000")).toBeVisible();
  await noSideways(buyer, "the cart");
  await buyer.getByRole("button", { name: "Remove Plain cap" }).click();
  await expect(buyer.getByRole("link", { name: "Cart, 1 item" })).toBeVisible();
  await buyer.getByRole("link", { name: "Check out" }).click();
  // Ordering needs an èki account. The bag is still there after making one.
  await expect(buyer.getByRole("heading", { name: "Create your free account to order" })).toBeVisible();
  await expect(buyer).toHaveURL(/sign-up\?next=/);
  await signUp(buyer, "Tola Ade", address("tola"), "", new URL(buyer.url()).search);
  await confirmEmail(buyer, "Check out");
  await expect(buyer.getByRole("heading", { name: "Check out" })).toBeVisible();
  await buyer.getByText("Deliver to Ikeja").click();
  await buyer.getByLabel("Discount code").fill("wrong");
  await buyer.getByRole("button", { name: "Use", exact: true }).click();
  await expect(buyer.getByText("That discount code is not valid.")).toBeVisible();
  await buyer.getByLabel("Discount code").fill("welcome10");
  await buyer.getByRole("button", { name: "Use", exact: true }).click();
  await expect(buyer.getByText("WELCOME10 is applied.")).toBeVisible();
  await expect(buyer.getByText("₦12,300")).toBeVisible();
  await expect(buyer.getByLabel("Your name")).toHaveValue("Tola Ade");
  await buyer.getByLabel("Your name").fill("");
  await buyer.getByRole("button", { name: "Place order" }).click();
  await expect(buyer.getByText("Enter your name.")).toBeVisible();
  await buyer.getByLabel("Delivery address").fill("12 Allen Avenue");
  await buyer.getByLabel("Your name").fill("Tola Ade");
  await expect(buyer.getByText("Enter your name.")).toHaveCount(0);
  await expect(buyer.getByLabel("Your name")).toBeFocused();
  await buyer.getByLabel("Phone number").fill("08035551234");
  await buyer.getByText("Bank transfer", { exact: true }).click();
  await noSideways(buyer, "checkout");
  await buyer.getByRole("button", { name: "Place order" }).click();
  await expect(buyer.getByRole("heading", { name: "Thank you, Tola" })).toBeVisible();
  await expect(buyer.getByText("0123456789")).toBeVisible();
  await expect(buyer).toHaveURL(/order\/[\w-]{32}$/);
  const link = buyer.url();
  // The bag is empty now, and the order is listed in the account.
  await buyer.goto(url(null, `/shop/nkem-${id}`));
  await expect(buyer.getByRole("button", { name: "Cart, empty" }).or(buyer.getByRole("button", { name: /^Cart, 0/ })).or(buyer.getByRole("button", { name: "Cart", exact: true }))).toBeVisible();
  await buyer.goto(url("app", "/account"));
  await buyer.getByRole("link", { name: "Nkem Wears" }).click();
  await expect(buyer).toHaveURL(link);
  expect((await buyer.goto(`${link}/receipt`))!.status(), "no receipt before the money").toBe(404);
  await buyer.goto(link);
  await buyer.getByRole("button", { name: /sent/i }).click();
  await expect(buyer.getByText("is checking for your transfer")).toBeVisible();

  // The seller finds it, checks the bank and moves it along.
  await go("");
  await settle(page, "Tola Ade says they have paid for order 1001");
  await go("/orders");
  await page.getByRole("link", { name: "1001" }).click();
  await page.getByRole("button", { name: "The money is in my account" }).click();
  await settle(page, "Payment received");
  // Folded away when there are people on èki to ask.
  if (!(await page.getByLabel("Rider's name").isVisible())) await page.getByText("Use your own rider").click();
  await page.getByLabel("Rider's name").fill("Musa Bello");
  await page.getByLabel("Rider's phone").fill("08039998888");
  await page.getByRole("button", { name: "Save rider" }).click();
  await settle(page, "Musa Bello");
  for (const step of ["Accept order", "Start preparing", "Mark as ready", "Send it out", "Mark as delivered"]) await page.getByRole("button", { name: step }).click();
  await expect(page.getByText("Refund this order")).toBeVisible();
  await noSideways(page, "order");
  await buyer.goto(link);
  await expect(buyer.getByRole("heading", { name: "All done" })).toBeVisible();
  await expect(buyer.getByText("Musa Bello")).toBeVisible();
  await buyer.getByRole("link", { name: "Get your receipt" }).click();
  await expect(buyer.getByRole("heading", { name: "Receipt" })).toBeVisible();
  await expect(buyer.getByText("Paid. Bank transfer")).toBeVisible();
  await noSideways(buyer, "receipt");
  await page.getByText("Refund this order").click();
  await page.getByLabel(/^Amount/).fill("99999");
  await page.getByRole("button", { name: "Record refund" }).click();
  await settle(page, "That is more than is left to refund.");
  await page.getByLabel(/^Amount/).fill("300");
  await page.getByLabel("Put the goods back in stock").check();
  await page.getByRole("button", { name: "Record refund" }).click();
  await settle(page, "Partly refunded");
  await page.getByText("Refund this order").click();
  await expect(page.getByLabel("Put the goods back in stock"), "they are back").toHaveCount(0);
  // The customer asks for the rest back. The shop says no, and says why.
  await buyer.goto(link);
  await buyer.getByRole("button", { name: "Ask for a refund" }).click();
  await buyer.getByLabel("What went wrong?").fill("The sleeve is torn.");
  await noSideways(buyer, "refund request");
  await buyer.getByRole("button", { name: "Send request" }).click();
  await settle(buyer, "will answer you here");
  await expect(buyer.getByRole("button", { name: "Ask for a refund" })).toHaveCount(0);
  await go(`/orders?show=refunds`);
  await settle(page, "Asks for a refund");
  await page.getByRole("link", { name: "1001" }).click();
  await settle(page, "The sleeve is torn.");
  await page.getByText("Refuse this refund").click();
  await page.getByLabel("Your answer").fill("It left us whole.");
  await noSideways(page, "refund answer");
  await page.getByRole("button", { name: "Send answer" }).click();
  await settle(page, "Refund request refused");
  await buyer.reload();
  await settle(buyer, "It left us whole.");
  await go(`/orders`);
  await page.getByRole("link", { name: "Completed" }).click();
  await page.getByRole("link", { name: "1001" }).click();
  await expect(page).toHaveURL(/orders\/[0-9a-f-]{36}$/);
  await page.goto(`${page.url()}/print?as=receipt`);
  await expect(page.getByRole("heading", { name: "Receipt" })).toBeVisible();
  // The figures are the real ones.
  await go("");
  await settle(page, "₦12,000");
  await settle(page, "after ₦300 refunded");
  await noSideways(page, "home");
  await go("/stock");
  await expect(page.getByLabel("Stock of Adire shirt, Large, Red")).toHaveValue("2");
  await page.getByLabel("Stock of Adire shirt, Large, Red").fill("9");
  await page.getByRole("button", { name: "Save stock" }).click();
  await settle(page, "Stock saved");

  // A sale across the counter makes a receipt and leaves the stock right.
  await go("/orders/new");
  await page.getByRole("button", { name: "One more Adire shirt, Large, Red" }).click();
  await page.getByRole("button", { name: "One more Adire shirt, Large, Red" }).click();
  await page.getByLabel("Customer's name").fill("Uche");
  await noSideways(page, "new receipt");
  await page.getByRole("button", { name: "Save and make receipt" }).click();
  await settle(page, "Sale saved.");
  await settle(page, "₦24,000");
  const shared = new URL((await page.getByRole("link", { name: "Send on WhatsApp" }).getAttribute("href"))!).searchParams.get("text")!.match(/http\S+/)![0];
  const guest = await (await browser.newContext()).newPage();
  await guest.goto(shared);
  await expect(guest.getByRole("heading", { name: "Receipt" })).toBeVisible();
  await expect(guest.getByText("Paid. Cash")).toBeVisible();
  await go("/stock");
  await expect(page.getByLabel("Stock of Adire shirt, Large, Red")).toHaveValue("7");

  // A second person helps with stock, and only stock.
  const helperEmail = address("helper");
  await go("/team");
  await page.getByLabel("Their email").fill(helperEmail);
  await page.getByLabel("Role").selectOption("inventory_manager");
  await page.getByRole("button", { name: "Invite" }).click();
  const invitation = await page.getByLabel("Invitation link").inputValue();
  const helper = await (await browser.newContext()).newPage();
  await helper.goto(invitation);
  await expect(helper.getByText("Sign in with the email your invitation went to")).toBeVisible();
  await helper.getByRole("link", { name: "Create an account" }).click();
  await expect(helper).toHaveURL(/sign-up\?join=/);
  const join = new URL(helper.url()).search;
  await signUp(helper, "Helper", helperEmail, "", join);
  await helper.getByLabel("Code from the email").fill("424242");
  await helper.getByRole("button", { name: "Confirm email" }).click();
  await expect(helper.getByRole("heading", { name: "Join Nkem Wears" })).toBeVisible();
  await helper.getByRole("button", { name: "Join the team" }).click();
  await expect(helper.getByRole("heading", { name: "Nkem Wears", exact: true })).toBeVisible();
  for (const [path, status] of [["/stock", 200], ["/orders", 200], ["/orders/new", 404], ["/customers", 404], ["/discounts", 404], ["/team", 404], ["/settings", 404], ["/design", 404], ["/export/orders", 404], ["/export/customers", 404]] as const)
    expect((await helper.goto(url("app", base + path)))!.status(), path).toBe(status);
  await helper.goto(url("app", `${base}/orders?show=all`));
  await helper.getByRole("link", { name: "1001" }).click();
  await expect(helper.getByRole("heading", { name: "Order 1001" })).toBeVisible();
  expect(await helper.content()).not.toMatch(/Tola|Allen Avenue|5551234/);
  await expect(helper.getByRole("button", { name: /refund/i })).toHaveCount(0);

  // The customer asks to be forgotten. The sale stays.
  await go("/customers");
  await page.getByRole("link", { name: "Tola Ade" }).click();
  await page.getByText("Remove their personal details").click();
  await page.getByRole("button", { name: "Remove details" }).click();
  await settle(page, "Their personal details are removed.");
  await go("/orders?show=all");
  expect(await page.content()).not.toMatch(/Tola|Allen Avenue|5551234/);
  expect(problems.filter((p) => !/status of 4\d\d/.test(p))).toEqual([]);
});

test("an order can be placed with the keyboard alone", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const id = unique();
  await signUp(page, "Kemi", address("kemi"));
  await confirmEmail(page);
  const shop = await openShop(page, { name: "Kemi Bakes", slug: `kemi-${id}`, category: "Cakes and bakery", template: "Counter", product: "Meat pie", price: "800" });
  await page.goto(url("app", `/stores/${shop}/settings`));
  await page.getByLabel("Customers can collect from me").check();
  await page.getByRole("button", { name: "Save collection" }).click();
  await settle(page, "Saved");
  await page.getByLabel("Accept payment on delivery").check();
  await page.getByRole("button", { name: "Save pay on delivery" }).click();
  await expect(page.getByText("Saved").nth(1)).toBeVisible();
  await page.getByLabel("Customers can send their own rider").check();
  await page.getByRole("button", { name: "Save rider choice" }).click();
  await expect(page.getByText("Saved").nth(2)).toBeVisible();

  // The buyer already has an account. The seller's does: anyone on èki can buy from any shop.
  const buyer = await (await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 1200, height: 800 }, isMobile: false, hasTouch: false })).newPage();
  const press = async (name: string | RegExp, role: "link" | "button" | "radio" | "textbox", key = "Enter") => {
    const target = buyer.getByRole(role, { name }).first();
    await expect(target).toBeVisible();
    for (let i = 0; i < 60 && !(await target.evaluate((el) => el === document.activeElement)); i++) await buyer.keyboard.press("Tab");
    await expect(target, `Tab reaches ${name}`).toBeFocused();
    if (key) await buyer.keyboard.press(key);
  };
  await buyer.goto(url(`kemi-${id}`, "/shop"));
  await press("Meat pie", "link");
  await press(/^Add to cart/, "button");
  await press("Check out", "link");
  // The total comes slowly, as on a weak connection. Every control still has to be reachable.
  await buyer.route("**/buy/**", async (route) => { if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 1500)); await route.continue(); });
  // Tab goes to the group, and the arrow keys move within it.
  await press(/Collect it yourself/, "radio", "ArrowDown");
  await expect(buyer.getByRole("radio", { name: /Send my own rider/ })).toBeChecked();
  await press("Your name", "textbox", "");
  await buyer.keyboard.press("Control+A");
  await buyer.keyboard.type("Sade");
  await press("Phone number", "textbox", "");
  await buyer.keyboard.press("Control+A");
  await buyer.keyboard.type("08031112222");
  await press("Place order", "button", "");
  await expect(buyer.getByText("Goods", { exact: true })).toBeVisible();
  await buyer.keyboard.press("Enter");
  await expect(buyer.getByRole("heading", { name: "Thank you, Sade" })).toBeVisible();
  // Until the page's script has loaded, the browser would send the form itself and lose what was typed.
  const early = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await early.goto(buyer.url());
  await expect(early.getByRole("button", { name: "Save rider" })).toBeDisabled();
  await press("Rider's name", "textbox", "");
  await buyer.keyboard.type("Ibrahim");
  await press("Rider's phone", "textbox", "");
  await buyer.keyboard.type("08037776666");
  await press("Save rider", "button");
  await expect(buyer.getByText("Your rider is Ibrahim")).toBeVisible();
  await page.goto(url("app", `/stores/${shop}`));
  await settle(page, "Ibrahim is the rider for order 1001");

  // On a phone, what does not fit in the tabs is a sheet away, and the sheet closes once something is chosen.
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("dialog").or(page.locator("#more")).getByRole("link", { name: "Team" }).click();
  await expect(page.getByRole("heading", { name: "Team", level: 1 })).toBeVisible();
  await expect(page.locator("#more")).toBeHidden();
  await page.getByRole("navigation", { name: "Your shop" }).getByRole("link", { name: "Stock" }).click();
  await expect(page.getByRole("heading", { name: "Stock", level: 1 })).toBeVisible();
  await noSideways(page, "the stock page");
});

test("a visitor finds things across shops, and the assistant says when it is only searching", async ({ page }) => {
  const nonsense = `zz${unique()}`;
  // The front door says what èki is and leads to the market.
  await page.goto(url(null));
  await expect(page.getByRole("heading", { level: 1, name: "Your market. Your world." })).toBeVisible();
  await noSideways(page, "the landing page");
  await page.getByRole("link", { name: "Read the èki policies" }).click();
  await expect(page.getByText("Goods must be paid for before they are handed to the customer.")).toBeVisible();
  await expect(page.getByText("Inspect goods before you make payment")).toBeVisible();
  await noSideways(page, "the policies");
  await page.goto(url(null));
  await page.getByRole("link", { name: "Enter the market" }).first().click();
  await expect(page).toHaveURL(url(null, "/market"));
  await expect(page.getByRole("heading", { name: "Everything on the market" })).toBeVisible();
  // The street leads straight to something each shop sells.
  const street = page.getByRole("list", { name: "Shops on the market" }).getByRole("link");
  await expect(street.first()).toBeVisible();
  expect(await street.first().getAttribute("href")).toMatch(/^\/shop\/[^/]+\/products\//);
  await noSideways(page, "the marketplace");
  await page.getByLabel("What are you looking for?").fill(`${nonsense} qqvx`);
  await page.getByRole("button", { name: "Ask èki" }).click();
  await expect(page.getByText("Nothing on èki matches that yet.")).toBeVisible();
  // The search box, and the list of departments, work before any script has loaded.
  await page.getByRole("searchbox", { name: "Search èki" }).fill(nonsense);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByRole("heading", { name: `Results for ${nonsense}` })).toBeVisible();
  await expect(page.getByText("No shop has that yet.")).toBeVisible();
  for (const path of ["/find?sort=nope&page=-3&min=x&max=9&offer=1&ready=1&kind=nope", "/find?page=400", "/find?q=a&q=b", "/find?q=zzqx", "/find?q=%27%3B--%20%26%7C!()", "/find?category=nope", "/shops", "/sell", "/credits"]) {
    expect((await page.goto(url(null, path)))!.status(), path).toBe(200);
    await noSideways(page, path);
  }
  // Nobody can spend the assistant's budget from another site.
  const ask = (headers: Record<string, string>, body: string) => send("localhost:3100", "/ask", "POST", { "content-type": "application/json", ...headers }, body);
  const good = JSON.stringify({ question: "boots", before: [] });
  expect((await ask({}, good)).status).toBe(403);
  expect((await ask({ origin: "https://evil.example" }, good)).status).toBe(403);
  expect((await ask({ origin: "http://localhost:3100" }, "{")).status).toBe(400);
  expect((await ask({ origin: "http://localhost:3100" }, JSON.stringify({ question: "x".repeat(301), before: [] }))).status).toBe(400);
  expect((await ask({ origin: "http://localhost:3100" }, good)).status).toBe(200);
});
