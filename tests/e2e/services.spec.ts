import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { address, confirmEmail, neverCloses, noSideways, openShop, photo, putOnMarket, settle, shopAt, signUp, unique, url } from "./helpers";

/** Pictures for looking at, only when asked for with SHOTS=folder. */
const look = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/w-${name}.png`, fullPage: true }); };

test("a barber is booked for a time and runs a line, on èki or by WhatsApp, and a category they name shows on the market", async ({ page, browser }) => {
  test.setTimeout(200_000);
  const id = unique();
  const own = `Clipper care ${id}`;
  await signUp(page, "Tobi", address("tobi"));
  await confirmEmail(page);
  const shop = await openShop(page, { name: "Tobi Cuts", slug: `tobi-${id}`, service: "Barbers", minutes: "30", template: "Market", product: "Low cut", price: "3000" });
  await page.goto(url("app", `/stores/${shop}`));
  await expect(page.getByText("For now customers pay you in person.")).toBeVisible();
  await expect(page.getByText("Check when you can be booked")).toBeVisible();
  await neverCloses(shop);
  await page.goto(url("app", `/stores/${shop}/settings`));
  await page.getByLabel("What do you charge to come? (NGN)").fill("1500");
  await page.getByLabel("Where do you go? (optional)").fill("Yaba");
  await page.getByLabel("Book at least").selectOption("0");
  await page.getByRole("button", { name: "Save bookings" }).click();
  await settle(page, "Saved");
  await noSideways(page, "settings");
  await look(page, "settings");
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
  // A home visit shows its price, and one at the shop has no such line.
  await buyer.getByRole("radio", { name: /Come to me/ }).check();
  await expect(buyer.getByText("Coming to you", { exact: true })).toBeVisible();
  await expect(buyer.getByText("₦4,500", { exact: true })).toBeVisible();
  await buyer.getByRole("radio", { name: /At Tobi Cuts/ }).check();
  await expect(buyer.getByText("Coming to you", { exact: true })).toHaveCount(0);
  await buyer.getByRole("button", { name: /^Book this time|^Send booking/ }).click();
  await expect(buyer.getByText("Choose a time, or join the line.")).toBeVisible();
  await buyer.getByRole("radiogroup", { name: "Day" }).getByRole("radio").nth(2).check();
  await buyer.getByRole("radio", { name: "10:30" }).check();
  await noSideways(buyer, "booking");
  await look(buyer, "time");
  await buyer.getByRole("button", { name: /^Book this time/ }).click();
  await expect(buyer.getByRole("heading", { name: "You are booked" })).toBeVisible();
  await expect(buyer.getByText(/10:30/).first()).toBeVisible();
  // They change their mind about the time without asking anyone.
  await buyer.getByRole("button", { name: "Change the time" }).click();
  await buyer.getByRole("radiogroup", { name: "Day" }).getByRole("radio").nth(2).check();
  await buyer.getByRole("radio", { name: "11:30" }).check();
  await buyer.getByRole("button", { name: "Move it" }).click();
  await expect(buyer.getByText(/11:30/).first()).toBeVisible();

  // Someone walks in, and a second customer joins the line from their phone.
  await page.goto(url("app", `/stores/${shop}/work`));
  await expect(page.getByRole("heading", { name: /Coming up/ })).toBeVisible();
  await page.getByText("Add someone who walked in").click();
  await page.getByLabel("Name", { exact: true }).fill("Sola");
  await page.getByRole("button", { name: "Put them in the line" }).click();
  await expect(page.getByRole("link", { name: "Sola" })).toBeVisible();
  await buyer.goto(shopAt(`tobi-${id}`));
  await expect(buyer.getByText(/Waiting time now/)).toBeVisible();
  await buyer.getByRole("link", { name: "Low cut" }).first().click();
  await buyer.getByRole("button", { name: /^Book this/ }).click();
  await buyer.getByRole("dialog").getByRole("link", { name: "Check out" }).click();
  await buyer.getByRole("radio", { name: /At Tobi Cuts/ }).check();
  await buyer.getByRole("radio", { name: /Join the line now/ }).check();
  await expect(buyer.getByText("1 person ahead of you.")).toBeVisible();
  await buyer.getByLabel("How long does it take you to get there?").selectOption("10");
  await buyer.getByRole("button", { name: /^Join the line/ }).click();
  await expect(buyer.getByRole("heading", { name: "You are number 2 in line" })).toBeVisible();
  await expect(buyer.getByText("Leave by")).toBeVisible();
  await noSideways(buyer, "the line");
  await look(buyer, "line");
  await buyer.getByRole("button", { name: "I am at the shop" }).click();
  await expect(buyer.getByText("Tobi Cuts knows you are here.")).toBeVisible();

  // The barber works through it, and the customer's page follows.
  await page.reload();
  await expect(page.getByText("Here now").first()).toBeVisible();
  await noSideways(page, "bookings");
  await look(page, "board");
  await page.getByRole("button", { name: "Start now" }).first().click();
  await page.getByRole("button", { name: "Done and paid" }).click();
  await expect(page.getByRole("link", { name: "Sola" })).toHaveCount(0);
  await buyer.reload();
  await expect(buyer.getByRole("heading", { name: "You are next" })).toBeVisible();
  await page.getByRole("button", { name: "Start now" }).first().click();
  await expect(page.getByRole("button", { name: "Done and paid" })).toBeVisible();
  await buyer.reload();
  await expect(buyer.getByRole("heading", { name: "It is your turn" })).toBeVisible();
  await page.getByRole("button", { name: "Done and paid" }).click();
  await expect(page.getByText(/Should finish around/)).toHaveCount(0);
  await expect(page.getByText("Nobody is waiting.")).toBeVisible();
  await buyer.reload();
  await expect(buyer.getByRole("heading", { name: "All done" })).toBeVisible();
});

test("a designer sells packages: questions, delivery, a change, payment and the finished files", async ({ page, browser }) => {
  test.setTimeout(200_000);
  const id = unique();
  await signUp(page, "Zainab", address("zainab"));
  await confirmEmail(page);
  // The set-up needs one simple service first. Packages are added from the shop's own pages.
  await page.getByRole("radio", { name: /^I offer a service/ }).check();
  await page.getByText("Graphic design", { exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Shop name").fill("Zee Studio");
  await page.getByLabel("Phone or WhatsApp").fill("0803 123 4567");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Your shop's address").fill(`zee-${id}`);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Name of the service").fill("Logo design");
  const basic = page.getByRole("group", { name: "Basic" });
  await basic.getByLabel(/^Price/).fill("20000");
  await basic.getByLabel("Ready in, days").fill("3");
  await basic.getByLabel("What is included").fill("One idea\nPNG file");
  await page.getByRole("button", { name: "Add another package" }).click();
  const standard = page.getByRole("group", { name: "Standard" });
  await standard.getByLabel(/^Price/).fill("45000");
  await standard.getByLabel("Ready in, days").fill("5");
  await standard.getByLabel("What is included").fill("One idea\nPNG file\nPrint file");
  await page.getByLabel(/^Questions for the customer/).fill("What is your business called?");
  await page.getByRole("button", { name: "Add service" }).click();
  await settle(page, "Added Logo design");
  await noSideways(page, "packages");
  await look(page, "packs");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Open my shop" }).click();
  await expect(page.getByText("Your shop is open.")).toBeVisible();
  const shop = /stores\/([0-9a-f-]{36})/.exec(page.url())![1]!;

  const buyer = await (await browser.newContext({ storageState: await page.context().storageState() })).newPage();
  await buyer.goto(shopAt(`zee-${id}`));
  await buyer.getByRole("link", { name: "Logo design" }).first().click();
  await expect(buyer.getByRole("heading", { name: "Compare packages" })).toBeVisible();
  await buyer.getByRole("radio", { name: "Standard" }).check();
  await noSideways(buyer, "the packages");
  await look(buyer, "product");
  await buyer.getByRole("link", { name: /^Continue/ }).click();
  await buyer.getByRole("button", { name: /^Send order/ }).click();
  await expect(buyer.getByText("Answer this, so the work can start.")).toBeVisible();
  await buyer.getByLabel("What is your business called?").fill("Mama Put Express");
  await buyer.getByRole("button", { name: /^Send order/ }).click();
  await expect(buyer.getByRole("heading", { name: "Thank you, Zainab" })).toBeVisible();

  await page.goto(url("app", `/stores/${shop}/work`));
  await page.getByRole("link", { name: "Look and answer" }).click();
  await expect(page.getByText("Mama Put Express")).toBeVisible();
  await page.getByRole("button", { name: /^(Accept|Start)/ }).first().click();
  await page.getByRole("button", { name: "Deliver the work" }).click();
  await page.locator('input[type="file"]').first().setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: await photo("#0B7043") });
  await expect(page.getByRole("button", { name: "Leave out logo.png" })).toBeVisible();
  await page.getByLabel("Message (optional)").fill("Here is the first idea.");
  await page.getByRole("button", { name: "Deliver", exact: true }).click();
  await expect(page.getByText("You delivered the work", { exact: false }).first()).toBeVisible();

  // Until it is paid for, every address of the file gives the marked copy.
  await buyer.reload();
  await expect(buyer.getByRole("heading", { name: "Your work is ready" })).toBeVisible();
  await look(buyer, "delivered");
  const small = (await buyer.getByRole("img", { name: "logo.png" }).getAttribute("src"))!;
  for (const at of [small, small.replace("?small", "")]) {
    const got = await buyer.request.get(new URL(at, buyer.url()).href);
    expect([got.headers()["content-type"], got.headers()["content-disposition"]]).toEqual(["image/webp", undefined]);
  }
  await buyer.getByRole("button", { name: "Ask for a change" }).click();
  await buyer.getByLabel("What should change?").fill("Please make it blue.");
  await buyer.getByRole("button", { name: "Ask for this change" }).click();
  await expect(buyer.getByRole("heading", { name: "Your work is in progress" })).toBeVisible();

  await page.reload();
  await expect(page.getByText("Please make it blue.")).toBeVisible();
  await page.getByRole("button", { name: "Deliver the changes" }).click();
  await page.locator('input[type="file"]').first().setInputFiles({ name: "logo-blue.png", mimeType: "image/png", buffer: await photo("#1040c0") });
  await expect(page.getByRole("button", { name: "Leave out logo-blue.png" })).toBeVisible();
  await page.getByRole("button", { name: "Deliver", exact: true }).click();
  await expect(page.getByRole("img", { name: "logo-blue.png" })).toBeVisible();
  await look(page, "job");
  await page.getByRole("button", { name: "The money is in my account" }).click();
  await expect(page.getByRole("button", { name: "Mark as done" })).toBeVisible();
  await buyer.reload();
  const blue = buyer.getByRole("link", { name: "logo-blue.png", exact: true }).last();
  await expect(blue).toBeVisible();
  const full = (await blue.getAttribute("href"))!;
  expect((await buyer.request.get(new URL(full, buyer.url()).href)).headers()["content-type"]).toBe("image/png");
  await buyer.getByRole("button", { name: "Accept the work" }).click();
  await buyer.getByRole("button", { name: "Yes, I am happy with it" }).click();
  await expect(buyer.getByRole("heading", { name: "All done" })).toBeVisible();
  await noSideways(buyer, "the finished job");
  await look(buyer, "done");
});

test("a photographer takes a session, and the customer picks the pictures to finish", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const id = unique();
  await signUp(page, "Uche", address("uche"));
  await confirmEmail(page);
  const shop = await openShop(page, { name: "Uche Frames", slug: `uche-${id}`, service: "Photography", pack: { days: "4", minutes: "60", photos: "1" }, template: "Market", product: "Portraits", price: "40000" });
  const buyer = await (await browser.newContext({ storageState: await page.context().storageState() })).newPage();
  await buyer.goto(shopAt(`uche-${id}`));
  await buyer.getByRole("link", { name: "Portraits" }).first().click();
  await expect(buyer.getByText("1 hr session, 1 finished picture")).toBeVisible();
  await buyer.getByRole("link", { name: /^Pick a time/ }).click();
  await buyer.getByRole("radio", { name: /At Uche Frames/ }).check();
  await expect(buyer.getByRole("radio", { name: /Join the line|Come now/ })).toHaveCount(0);
  await buyer.getByRole("radiogroup", { name: "Day" }).getByRole("radio").nth(1).check();
  await buyer.getByRole("radio", { name: "11:00" }).check();
  await buyer.getByRole("button", { name: "Book the session" }).click();
  await expect(buyer.getByRole("heading", { name: "You are booked" })).toBeVisible();

  await page.goto(url("app", `/stores/${shop}/orders`));
  await page.getByRole("link", { name: "1001" }).click();
  // The owner can move it too, to a time the shop has free.
  await page.getByRole("button", { name: "Move it to another time" }).click();
  await page.getByRole("radio", { name: "12:00" }).check();
  await page.getByRole("button", { name: "Move it", exact: true }).click();
  await expect(page.getByText(/, 12:00/).first()).toBeVisible();
  await page.getByRole("button", { name: /session/i }).first().click();
  await expect(page.getByText(/Deliver this by/)).toBeVisible();
  // Small copies first, for the customer to choose from.
  await page.locator('input[type="file"]').first().setInputFiles([{ name: "one.png", mimeType: "image/png", buffer: await photo("#a33") }, { name: "two.png", mimeType: "image/png", buffer: await photo("#33a") }]);
  await expect(page.getByRole("button", { name: "Leave out two.png" })).toBeVisible();
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByRole("img", { name: "two.png" })).toBeVisible();
  await buyer.reload();
  await buyer.getByRole("button", { name: "Choose two.png" }).click();
  await expect(buyer.getByText("1 of 1 chosen.")).toBeVisible();
  await buyer.getByRole("button", { name: "Choose one.png" }).click();
  await expect(buyer.getByRole("alert").filter({ hasText: /\S/ }).first()).toBeVisible();
  await noSideways(buyer, "the pictures");
  await look(buyer, "shoot");
  await page.reload();
  await expect(page.getByText("They have chosen 1 of 1 pictures to finish.")).toBeVisible();
  await page.getByRole("button", { name: "Deliver the work" }).click();
  await page.getByLabel("Link to the files (optional)").fill("https://drive.google.com/some-album");
  await page.getByRole("button", { name: "Deliver", exact: true }).click();
  await expect(page.getByText(/You delivered the work/)).toBeVisible();
  await buyer.reload();
  await expect(buyer.getByRole("heading", { name: "Your work is ready" })).toBeVisible();
  await look(buyer, "shoot-done");
});

test("a coach whose work is not on any list opens a shop, and meets a customer on a call", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const id = unique(), trade = `Chess coaching ${id}`;
  await signUp(page, "Ngozi", address("ngozi"));
  await confirmEmail(page);
  await page.getByRole("radio", { name: /^I offer a service/ }).check();
  await expect(page.getByRole("button", { name: "Barbers", exact: true })).toBeVisible();
  // What èki knows is offered while they type, and brings its usual way of working.
  await page.getByLabel("What do you do?").fill("transl");
  await page.getByRole("button", { name: "Translation", exact: true }).click();
  await expect(page.getByRole("radio", { name: /^Remotely/ })).toBeChecked();
  await page.getByLabel("What do you do?").fill(trade);
  await expect(page.getByText(/becomes its own category/)).toBeVisible();
  await expect(page.getByRole("radio", { name: /^Remotely/ })).not.toBeChecked();
  await noSideways(page, "set-up");
  await look(page, "what");
  await page.getByRole("radio", { name: /^By appointment/ }).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Shop name").fill("Ngozi Plays");
  await page.getByLabel("Phone or WhatsApp").fill("0803 123 4567");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Your shop's address").fill(`ngozi-${id}`);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Name of the service").fill("One hour of chess");
  await expect(page.getByRole("radio", { name: /^By appointment/ })).toBeChecked();
  await page.getByLabel(/^Price \(/).fill("9000");
  await page.getByLabel(/^How long does it take/).fill("60");
  await page.getByLabel("Where is it done?").selectOption({ label: "Online, on a call or video" });
  await page.getByRole("button", { name: "Add service" }).click();
  await expect(page.getByText("9,000, service")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: /^Open/ }).click();
  await expect(page).toHaveURL(/\/stores\/[0-9a-f-]{36}(\?|$|\/)/);
  const shop = /stores\/([0-9a-f-]{36})/.exec(page.url())![1]!;
  await neverCloses(shop);
  // The first step remembers the owner's own words.
  await page.goto(url("app", `/stores/${shop}/setup/1`));
  await expect(page.getByLabel("What do you do?")).toHaveValue(trade);
  await putOnMarket(shop);

  // Somewhere far away, the times are also shown on the customer's own clock.
  const far = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "America/New_York" });
  const buyer = await far.newPage();
  await signUp(buyer, "Sam", address("sam"), "", "?next=/account");
  await confirmEmail(buyer, "Your orders");
  await buyer.goto(url(null, "/categories?in=services"));
  await buyer.getByRole("link", { name: trade }).click();
  await expect(buyer.getByText("One hour of chess")).toBeVisible();
  await buyer.goto(shopAt(`ngozi-${id}`));
  await buyer.getByRole("link", { name: "One hour of chess" }).first().click();
  await expect(buyer.getByText(/Done on a call, wherever you are/)).toBeVisible();
  await buyer.getByRole("button", { name: /^Book this/ }).click();
  await buyer.getByRole("dialog").getByRole("link", { name: "Check out" }).click();
  await expect(buyer.getByText(/meets you on a call/)).toBeVisible();
  await buyer.getByRole("radiogroup", { name: "Day" }).getByRole("radio").nth(2).check();
  await buyer.getByRole("radio", { name: "10:30" }).check();
  await expect(buyer.getByText(/0[45]:30 where you are now/)).toBeVisible();
  await noSideways(buyer, "call");
  await look(buyer, "call");
  await buyer.getByRole("button", { name: /^Book this time/ }).click();
  await expect(buyer.getByRole("heading", { name: "You are booked" })).toBeVisible();
  await expect(buyer.getByText("Ngozi Plays sends the link for your call here.")).toBeVisible();

  await page.goto(url("app", `/stores/${shop}/orders`));
  await page.getByRole("link", { name: "1001" }).first().click();
  await expect(page.getByText("Send them the link for the call before it starts.")).toBeVisible();
  await page.getByLabel("Link to the call (optional)").fill("https://meet.example.com/chess");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByRole("link", { name: "https://meet.example.com/chess" })).toBeVisible();
  await buyer.reload();
  await expect(buyer.getByRole("link", { name: "https://meet.example.com/chess" })).toBeVisible();
  await look(buyer, "call-page");
  await far.close();
});
