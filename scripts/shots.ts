/**
 * Screenshots of every screen, phone and desktop, light and dark, side by side.
 *   node scripts/shots.ts <folder> [name=path ...]     BASE=http://localhost:3210
 */
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const [folder = "screenshots", ...picked] = process.argv.slice(2);
const base = process.env.BASE ?? "http://localhost:3000";
const full = process.env.FULL !== "0";
const pages = picked.length
  ? picked.map((p) => p.split("=") as [string, string])
  : ([["home", "/"], ["case", "/case/halden"], ["leave-it", "/case/linnet"], ["try", "/try"], ["tsenta", "/tsenta"]] as const);
const only = process.env.ONLY?.split(",");

mkdirSync(folder, { recursive: true });
const browser = await chromium.launch();
const jobs = pages.flatMap(([name, path]) =>
  [[390, 844], [1440, 900]].flatMap(([width, height]) =>
    (["light", "dark"] as const).map(async (colorScheme) => {
      const file = `${name}-${width}-${colorScheme}`;
      if (only && !only.some((o) => file.includes(o))) return;
      const context = await browser.newContext({ viewport: { width: width!, height: height! }, colorScheme, deviceScaleFactor: width === 390 ? 2 : 1, reducedMotion: "reduce" });
      const page = await context.newPage();
      page.on("console", (m) => m.type() === "error" && console.log(file, "console:", m.text()));
      page.on("pageerror", (e) => console.log(file, "error:", e.message));
      await page.goto(base + path, { waitUntil: "networkidle" });
      const skip = page.getByRole("button", { name: "Skip" });
      if (await skip.isVisible().catch(() => false)) await skip.click();
      await page.waitForTimeout(400);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (wide > 0) console.log(file, `scrolls sideways by ${wide}px`);
      await page.screenshot({ path: `${folder}/${file}.png`, fullPage: full });
      await context.close();
    }),
  ),
);
await Promise.all(jobs);
await browser.close();
