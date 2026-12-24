import { defineConfig, devices } from "@playwright/test";

const env = {
  DATABASE_URL: process.env.DATABASE_URL ?? "postgres://eki_owner:dev@127.0.0.1/eki_test",
  APP_DB_PASSWORD: process.env.APP_DB_PASSWORD ?? "devapp",
  BASE_DOMAIN: "localhost:3100",
  BETTER_AUTH_SECRET: "only-for-tests-only-for-tests-only-for-tests",
  MAIL_DIR: ".mail/test",
  EKI_RATE_LIMIT: "off",
};
Object.assign(process.env, env);

// Needs a finished build: npm run build
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: true,
  workers: 4,
  use: { ...devices["Pixel 7"], actionTimeout: 10_000, navigationTimeout: 15_000, trace: "retain-on-failure" },
  webServer: { command: "npx next start -p 3100", url: "http://localhost:3100/healthz", env, reuseExistingServer: false },
});
