import { expect, test, type Page } from "@playwright/test";
import { address, confirmEmail, openShop, signUp, unique, url } from "./helpers";

const settle = (page: Page, text: string) => expect(page.getByText(text).first()).toBeVisible();
const noSideways = async (page: Page, what: string) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${what} scrolls sideways`).toBeLessThanOrEqual(0);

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
  await expect(buyer.getByRole("heading", { name: "Check out" })).toHaveCount(0);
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
  await buyer.goto(url(`nkem-${id}`, "/shop"));
  await buyer.getByRole("link", { name: "Adire shirt" }).first().click();
  await expect(buyer.getByText("₦10,000").first()).toBeVisible();
  await buyer.getByRole("radio", { name: "Large" }).check();
  await buyer.getByRole("radio", { name: "Red" }).check();
  await expect(buyer.getByText("₦12,000").first()).toBeVisible();
  await buyer.getByRole("button", { name: /^Add to bag/ }).click();
  await buyer.getByRole("link", { name: "Check out" }).click();
  await expect(buyer.getByRole("heading", { name: "Check out" })).toBeVisible();
  await buyer.getByText("Deliver to Ikeja").click();
  await buyer.getByLabel("Discount code").fill("wrong");
  await buyer.getByRole("button", { name: "Use", exact: true }).click();
  await expect(buyer.getByText("That discount code is not valid.")).toBeVisible();
  await buyer.getByLabel("Discount code").fill("welcome10");
  await buyer.getByRole("button", { name: "Use", exact: true }).click();
  await expect(buyer.getByText("WELCOME10 is applied.")).toBeVisible();
  await expect(buyer.getByText("₦12,300")).toBeVisible();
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
  const link = buyer.url();
  await buyer.getByRole("button", { name: /sent/i }).click();
  await expect(buyer.getByText("is checking for your transfer")).toBeVisible();

  // The seller finds it, checks the bank and moves it along.
  await go("");
  await settle(page, "Tola Ade says they have paid for order 1001");
  await go("/orders");
  await page.getByRole("link", { name: "1001" }).click();
  await page.getByRole("button", { name: "The money is in my account" }).click();
  await settle(page, "Payment received");
  for (const step of ["Accept order", "Start preparing", "Mark as ready", "Send it out", "Mark as delivered"]) await page.getByRole("button", { name: step }).click();
  await expect(page.getByText("Refund this order")).toBeVisible();
  await noSideways(page, "order");
  await buyer.goto(link);
  await expect(buyer.getByRole("heading", { name: "All done" })).toBeVisible();
  await page.getByText("Refund this order").click();
  await page.getByLabel(/^Amount/).fill("99999");
  await page.getByRole("button", { name: "Record refund" }).click();
  await settle(page, "That is more than is left to refund.");
  await page.getByLabel(/^Amount/).fill("300");
  await page.getByRole("button", { name: "Record refund" }).click();
  await settle(page, "Partly refunded");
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
  await expect(page.getByLabel("Stock of Adire shirt, Large, Red")).toHaveValue("1");
  await page.getByLabel("Stock of Adire shirt, Large, Red").fill("9");
  await page.getByRole("button", { name: "Save stock" }).click();
  await settle(page, "Stock saved");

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
  for (const [path, status] of [["/stock", 200], ["/orders", 200], ["/customers", 404], ["/discounts", 404], ["/team", 404], ["/settings", 404], ["/design", 404], ["/export/orders", 404], ["/export/customers", 404]] as const)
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

  const buyer = await (await browser.newContext({ viewport: { width: 1200, height: 800 }, isMobile: false, hasTouch: false })).newPage();
  const press = async (name: string | RegExp, role: "link" | "button" | "radio" | "textbox", key = "Enter") => {
    const target = buyer.getByRole(role, { name }).first();
    await expect(target).toBeVisible();
    for (let i = 0; i < 60 && !(await target.evaluate((el) => el === document.activeElement)); i++) await buyer.keyboard.press("Tab");
    await expect(target, `Tab reaches ${name}`).toBeFocused();
    if (key) await buyer.keyboard.press(key);
  };
  await buyer.goto(url(`kemi-${id}`, "/shop"));
  await press("Meat pie", "link");
  await press(/^Add to bag/, "button");
  await press("Check out", "link");
  // The total comes slowly, as on a weak connection. Every control still has to be reachable.
  await buyer.route("**/checkout", async (route) => { if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 1500)); await route.continue(); });
  await press(/Collect it yourself/, "radio", "Space");
  await press("Your name", "textbox", "");
  await buyer.keyboard.type("Sade");
  await press("Phone number", "textbox", "");
  await buyer.keyboard.type("08031112222");
  await press("Place order", "button", "");
  await expect(buyer.getByText("Goods", { exact: true })).toBeVisible();
  await buyer.keyboard.press("Enter");
  await expect(buyer.getByRole("heading", { name: "Thank you, Sade" })).toBeVisible();
});
