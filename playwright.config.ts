import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

// These journeys use Clerk's real test instance, so they need its keys: CLERK_SECRET_KEY and
// NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, both starting with _test_. Clerk sends no email to the addresses used here.
if (!process.env.CLERK_SECRET_KEY?.startsWith("sk_test_")) throw new Error("Set Clerk's test keys. Never run these tests with live keys");
const env = {
  DATABASE_URL: process.env.DATABASE_URL ?? "postgres://eki_owner:dev@127.0.0.1/eki_test",
  APP_DB_PASSWORD: process.env.APP_DB_PASSWORD ?? "devapp",
  BASE_DOMAIN: "localhost:3100",
  TWO_STEP_SECRET: (process.env.TWO_STEP_SECRET ??= randomBytes(32).toString("hex")),
};
Object.assign(process.env, env);
// Behind a proxy, also run with NODE_USE_ENV_PROXY=1 so the server and this runner can reach Clerk.
const proxy = process.env.HTTPS_PROXY;

// Needs a finished build made with the same publishable key: npm run build
export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/clerk.ts",
  timeout: 60_000,
  fullyParallel: true,
  workers: 4,
  // With test keys only, Clerk's script takes its own test cookie away for a moment while a page loads, and a request
  // sent right then is treated as signed out. Live keys skip that check. A journey that needs its second go is reported as flaky.
  retries: 1,
  use: {
    ...devices["Pixel 7"], actionTimeout: 15_000, navigationTimeout: 20_000, trace: "retain-on-failure",
    ...(proxy ? { launchOptions: { proxy: { server: proxy, bypass: "localhost,*.localhost" } } } : {}),
  },
  expect: { timeout: 10_000 },
  webServer: { command: "npx next start -p 3100", url: "http://localhost:3100/healthz", env, reuseExistingServer: false },
});
