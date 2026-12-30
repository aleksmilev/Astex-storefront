import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end suite against the prod-like stack (`make prodlike`, then `make e2e`).
 * The data is reset by `php artisan db:seed --class=E2eSeeder` before the run (the Makefile and CI do that).
 */
const HOST_RULES =
  "MAP astex.localhost 127.0.0.1, MAP admin.astex.localhost 127.0.0.1";

export default defineConfig({
  testDir: "./specs",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: process.env["CI"] ? 1 : 0,
  workers: process.env["CI"] ? 2 : 1,
  reporter: process.env["CI"]
    ? [["line"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env["E2E_BASE_URL"] ?? "https://astex.localhost:8443",
    ignoreHTTPSErrors: true,
    locale: "bg-BG",
    timezoneId: "Europe/Sofia",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: { args: [`--host-resolver-rules=${HOST_RULES}`] },
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: /\.mobile\.spec\.ts$/,
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"] },
      testMatch: /\.mobile\.spec\.ts$/,
    },
  ],
});
