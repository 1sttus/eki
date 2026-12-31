import { expect, test } from "@playwright/test";
import { url } from "./helpers";

test("on a phone the market is an app, and on a computer it is not", async ({ page, browser, request }) => {
  await page.goto(url(null, "/market"));
  const tabs = page.getByRole("navigation", { name: "Main" });
  await expect(tabs.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
  await tabs.getByRole("link", { name: "Categories" }).click();
  await expect(page).toHaveURL(url(null, "/categories"));
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(url(null, "/market"));

  // The filters are a sheet from the bottom.
  await page.goto(url(null, "/find"));
  await expect(page.locator("#narrow")).toBeHidden();
  await page.getByRole("button", { name: "Filter" }).click();
  await page.locator("#narrow").getByLabel("Hide sold out").check();
  await page.locator("#narrow").getByRole("button", { name: "Show results" }).click();
  await expect(page).toHaveURL(/ready=1/);

  // Arriving from elsewhere, Back still leads somewhere.
  const fresh = await page.context().newPage();
  await fresh.goto(url(null, "/shops"));
  await fresh.getByRole("link", { name: "Back" }).click();
  await expect(fresh).toHaveURL(url(null, "/market"));

  // It can be kept on the home screen.
  const manifest = await request.get(url(null, "/app.webmanifest"));
  expect(manifest.headers()["content-type"]).toContain("manifest+json");
  const { icons, display } = await manifest.json();
  expect(display).toBe("standalone");
  for (const icon of icons) expect((await request.get(url(null, icon.src))).headers()["content-type"], icon.src).toBe("image/png");

  const desk = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false })).newPage();
  await desk.goto(url(null, "/market"));
  await expect(desk.getByRole("navigation", { name: "Main" })).toBeHidden();
  await expect(desk.getByRole("button", { name: "All categories" })).toBeVisible();
});
