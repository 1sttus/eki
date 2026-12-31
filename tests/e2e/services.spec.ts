import { expect, test } from "@playwright/test";
import { dayIn } from "@/modules/orders/ways";
import { address, confirmEmail, noSideways, openShop, putOnMarket, settle, shopAt, signUp, unique, url } from "./helpers";

test("a barber is booked for a day, on èki or by WhatsApp, and a category they name shows on the market", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const id = unique();
  const own = `Clipper care ${id}`;
  await signUp(page, "Tobi", address("tobi"));
  await confirmEmail(page);
  const shop = await openShop(page, { name: "Tobi Cuts", slug: `tobi-${id}`, category: "Services", template: "Market", product: "Low cut", price: "3000" });
  await page.goto(url("app", `/stores/${shop}`));
  await expect(page.getByText("For now customers pay you in person.")).toBeVisible();
  await page.goto(url("app", `/stores/${shop}/products`));
  await expect(page.getByText("₦3,000, service")).toBeVisible();
  // A service has no stock to count. Goods do, and can go in a category nobody has used before.
  await expect(page.getByLabel("How many in stock?")).toHaveCount(0);
  await page.getByRole("radio", { name: /^Goods/ }).check();
  await page.getByLabel("Product name").fill("Clipper oil");
  await page.getByLabel(/^Price \(/).fill("1500");
  await page.getByLabel("How many in stock?").fill("6");
  await page.getByLabel("Where on the èki market?").selectOption({ label: "Something else, I will name it" });
  await page.getByLabel("What do you call it?").fill("www.clippers.com");
  await page.getByRole("button", { name: "Add product" }).click();
  await settle(page, "Use letters and numbers only");
  // What was chosen is still chosen, so that sending it again sends the same thing.
  await expect(page.getByRole("radio", { name: /^Goods/ })).toBeChecked();
  await expect(page.getByLabel("Where on the èki market?")).toHaveValue("own");
  await expect(page.getByLabel("How many in stock?")).toHaveValue("6");
  await page.getByLabel("What do you call it?").fill(own);
  await page.getByRole("button", { name: "Add product" }).click();
  await settle(page, "Added Clipper oil.");
  await noSideways(page, "products");
  await putOnMarket(shop);

  // The market has the seller's own category, and the service is with the barbers.
  const buyer = await (await browser.newContext({ storageState: await page.context().storageState() })).newPage();
  await buyer.goto(url(null, "/market"));
  await expect(buyer.getByRole("link", { name: own }).first()).toBeAttached();
  await buyer.goto(url(null, "/categories?in=other"));
  await expect(buyer.getByRole("link", { name: own })).toBeVisible();
  await buyer.getByRole("link", { name: own }).click();
  await expect(buyer.getByRole("heading", { name: own })).toBeVisible();
  await expect(buyer.getByText("Clipper oil")).toBeVisible();
  await buyer.goto(url(null, "/find?category=services&kind=barber"));
  await buyer.locator(`main a[href*="tobi-${id}"]`, { hasText: "Low cut" }).first().click();
  await expect(buyer).toHaveURL(new RegExp(shopAt(`tobi-${id}`, "/products/")));

  // Both ways are on the page itself.
  const chat = new URL((await buyer.getByRole("link", { name: "Book on WhatsApp" }).getAttribute("href"))!);
  expect(chat.searchParams.get("text")).toBe("Hello Tobi Cuts, I would like to book:\n1 x Low cut (₦3,000)\nTotal: ₦3,000");
  await buyer.getByRole("button", { name: /^Book this/ }).click();
  const cart = buyer.getByRole("dialog");
  await expect(cart.getByRole("link", { name: "Book on WhatsApp" })).toBeVisible();
  await buyer.goto(url(null, "/cart"));
  await expect(buyer.getByRole("link", { name: "Book on WhatsApp" }).first()).toBeVisible();
  await buyer.getByRole("link", { name: "Check out" }).click();
  await buyer.getByRole("radio", { name: /At Tobi Cuts/ }).check();
  await expect(buyer.getByText("Delivery", { exact: true })).toHaveCount(0);
  await buyer.getByRole("button", { name: "Send booking" }).click();
  await expect(buyer.getByText("Choose the day you would like.")).toBeVisible();
  await buyer.getByLabel("Day").fill(dayIn("Africa/Lagos", 2));
  await buyer.getByLabel("Time (optional)").fill("10:30");
  await noSideways(buyer, "booking");
  await buyer.getByRole("button", { name: "Send booking" }).click();
  await expect(buyer.getByRole("heading", { name: "Thank you, Tobi" })).toBeVisible();
  await expect(buyer.getByText(/10:30/).first()).toBeVisible();

  await page.goto(url("app", `/stores/${shop}/orders`));
  await page.getByRole("link", { name: "1001" }).click();
  await expect(page.getByText(/10:30/)).toBeVisible();
  await page.getByRole("button", { name: "Accept booking" }).click();
  await page.getByRole("button", { name: "Done and paid" }).click();
  await expect(page.getByText("Completed").first()).toBeVisible();
  await buyer.reload();
  await expect(buyer.getByRole("heading", { name: "All done" })).toBeVisible();
});
