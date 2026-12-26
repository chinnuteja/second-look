import { defineConfig, devices } from "@playwright/test";

const phone = { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } };
const desktop = { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } };
const stub = "http://127.0.0.1:3313";

/** Both servers run the production build: `npm run test:e2e` makes one first. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 6,
  timeout: 30_000,
  expect: { timeout: 6_000 },
  reporter: [["dot"]],
  use: { baseURL: "http://localhost:3311", actionTimeout: 8_000, trace: "retain-on-failure" },
  projects: [
    { name: "phone", use: phone, testIgnore: /connected/ },
    { name: "desktop", use: desktop, testIgnore: /connected/ },
    // The same build with an AI key, a database and the Tsenta button switched on, all pointed at stand-ins.
    { name: "connected", use: { ...phone, baseURL: "http://localhost:3312" }, testMatch: /connected/ },
  ],
  webServer: [
    {
      command: "node node_modules/next/dist/bin/next start -p 3311", url: "http://localhost:3311/try",
      env: { ANTHROPIC_API_KEY: "", DATABASE_URL: "", TSENTA_CONNECT: "" },
    },
    { command: "node e2e/stand-ins.ts", url: `${stub}/ready` },
    {
      command: "node node_modules/next/dist/bin/next start -p 3312", url: "http://localhost:3312/tsenta",
      env: {
        ANTHROPIC_API_KEY: "stand-in", ANTHROPIC_BASE_URL: stub, DATABASE_URL: "postgres://postgres:postgres@127.0.0.1:3314/postgres?sslmode=disable",
        TSENTA_CONNECT: "on", SESSION_SECRET: "only-for-tests-only-for-tests-only-for-tests", APP_URL: "http://localhost:3312",
      },
    },
  ],
});
