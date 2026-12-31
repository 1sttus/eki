import { expect, test, type Page } from "@playwright/test";
import { address, confirmEmail, grantAdmin, noSideways, openShop, password, settle, shopAt, signInOnNewDevice, signUp, totp, unique, url } from "./helpers";

/** Pictures to look at, when a folder is named. */
const look = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/w-${name}.png`, fullPage: true }); };

test("someone signs up to deliver, is approved, and brings an order that must be paid for", async ({ page, browser }) => {
  test.setTimeout(200_000);
  const id = unique(), name = `Tunde ${id}`, seller = address("ify");
  const desktop = { viewport: { width: 1280, height: 800 }, isMobile: false };

  // From the front page to a request, with its mistakes explained.
  const rider = await (await browser.newContext()).newPage();
  await rider.goto(url(null));
  await rider.getByRole("link", { name: "Sign up as a delivery person" }).first().click();
  await expect(rider.getByRole("heading", { name: "Deliver for the shops near you" })).toBeVisible();
  await noSideways(rider, "the delivery page");
  await expect(rider.getByRole("link", { name: "Sign up as a delivery person" }).first()).toHaveAttribute("href", /sign-up\?next=\/deliver$/);
  await signUp(rider, name, address("tunde"), "", "?next=/deliver");
  await confirmEmail(rider, "Sign up as a delivery person");
  await rider.getByLabel("How do you deliver?").selectOption("motorcycle");
  await rider.getByLabel("Your state").fill("Lagos");
  await rider.getByLabel("Areas you deliver to").fill("Ikeja and Yaba");
  await rider.getByRole("button", { name: "Send to èki" }).click();
  await settle(rider, "Tick the box to accept the èki policies.");
  await expect(rider.getByLabel("Your state")).toHaveValue("Lagos");
  await settle(rider, "Enter the number on your vehicle.");
  await rider.getByLabel("Number plate").fill("kja 123");
  await rider.getByRole("checkbox").check();
  await rider.getByRole("button", { name: "Send to èki" }).click();
  await settle(rider, "èki is looking at your details");
  await noSideways(rider, "waiting to deliver");
  await look(rider, "rider-waiting");

  // A shop with an order to send. Its owner is also the administrator here.
  await signUp(page, "Ify", seller);
  await confirmEmail(page);
  const shop = await openShop(page, { name: "Ify Kitchen", slug: `ify-${id}`, category: "Food", template: "Counter", product: "Jollof tray", price: "9000" });
  await page.goto(url("app", `/stores/${shop}/settings`));
  await page.getByLabel("Accept payment on delivery").check();
  await page.getByRole("button", { name: "Save pay on delivery" }).click();
  await settle(page, "Saved");
  await page.getByLabel("Where do you deliver?").fill("Ikeja");
  await page.getByLabel(/^Delivery price/).fill("1500");
  await page.getByRole("button", { name: "Add area" }).click();
  await settle(page, "Added Ikeja");
  const buyer = await (await browser.newContext({ storageState: await page.context().storageState(), ...desktop })).newPage();
  await buyer.goto(shopAt(`ify-${id}`));
  await buyer.getByRole("link", { name: "Jollof tray" }).first().click();
  await buyer.getByRole("button", { name: /^Add to cart/ }).click();
  await buyer.getByRole("link", { name: "Check out" }).click();
  await buyer.getByText("Deliver to Ikeja").click();
  await buyer.getByLabel("Delivery address").fill("5 Quiet Lane");
  await buyer.getByLabel("Your name").fill("Bola Musa");
  await buyer.getByLabel("Phone number").fill("08035551234");
  await buyer.getByRole("button", { name: "Place order" }).click();
  await expect(buyer.getByRole("heading", { name: "Thank you, Bola" })).toBeVisible();

  // Nobody who is still waiting is offered.
  await page.goto(url("app", `/stores/${shop}/orders`));
  await page.getByRole("link", { name: "1001" }).click();
  await expect(page.getByRole("heading", { name: "Delivery person" })).toBeVisible();
  expect(await page.content()).not.toContain(name);

  grantAdmin(seller);
  const desk = await (await browser.newContext(desktop)).newPage();
  await signInOnNewDevice(desk, seller, password, "admin");
  await desk.getByRole("button", { name: "Set up my phone" }).click();
  await desk.getByLabel("Code from your authenticator app").fill(totp(await desk.getByTestId("totp-key").innerText()));
  await desk.getByRole("button", { name: "Turn on" }).click();
  await desk.getByRole("link", { name: /waiting for approval/ }).click();
  const card = desk.locator("li", { has: desk.getByRole("heading", { name }) });
  await expect(card.getByText("KJA 123")).toBeVisible();
  await look(desk, "admin-riders");
  await card.getByRole("button", { name: "Refuse" }).click();
  await expect(card.getByText("Give a reason.")).toBeVisible();
  await card.getByRole("button", { name: "Approve" }).click();
  await expect(card).toHaveCount(0);
  await rider.reload();
  await settle(rider, "You are taking deliveries");

  // The shop asks. The address and the phone number open only once the person accepts.
  await page.reload();
  const who = page.getByLabel("Who?");
  await who.selectOption((await who.locator("option", { hasText: name }).getAttribute("value"))!);
  await expect(page.getByLabel(/What you will pay them/)).toHaveValue("1500");
  await noSideways(page, "choosing who delivers");
  await look(page, "seller-ask");
  await page.getByRole("button", { name: "Ask them" }).click();
  await settle(page, `Waiting for ${name} to answer.`);
  await rider.reload();
  await expect(rider.getByRole("heading", { name: "New requests" })).toBeVisible();
  expect(await rider.content()).not.toMatch(/Quiet Lane|5551234/);
  await noSideways(rider, "a delivery request");
  await look(rider, "rider-asked");
  await rider.getByRole("button", { name: "Accept" }).click();
  await settle(rider, "5 Quiet Lane");
  await expect(rider.getByText(/The customer pays ₦10,500 before they get the goods/)).toBeVisible();
  await buyer.reload();
  await settle(buyer, name);
  await rider.getByRole("button", { name: "I have collected it" }).click();
  await settle(rider, "The shop has not marked this order as ready yet.");
  await page.reload();
  await settle(page, `${name} will deliver it.`);
  for (const step of ["Accept order", "Start preparing", "Mark as ready"]) await page.getByRole("button", { name: step }).click();
  await expect(page.getByRole("button", { name: "Send it out" })).toBeVisible();
  await rider.getByRole("button", { name: "I have collected it" }).click();
  await rider.getByRole("button", { name: "I have delivered it" }).click();
  await settle(rider, "This order is not paid for yet. Do not hand the goods over.");
  await noSideways(rider, "an unpaid delivery");
  await look(rider, "rider-unpaid");

  // The money reaches the shop. Now it can be handed over, and the customer's details are gone.
  await page.reload();
  await page.getByRole("button", { name: "The customer has paid" }).click();
  await settle(page, "Payment received");
  await rider.getByRole("button", { name: "I have delivered it" }).click();
  await expect(rider.getByRole("heading", { name: "Before" })).toBeVisible();
  await look(rider, "rider-done");
  expect(await rider.content()).not.toMatch(/Quiet Lane|5551234/);
  await page.reload();
  await settle(page, `${name} has delivered it.`);
  // Someone who only delivers comes back to their deliveries.
  await rider.goto(url("app"));
  await expect(rider.getByRole("heading", { name: "Your deliveries" })).toBeVisible();
});
