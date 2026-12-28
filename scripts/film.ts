/** Frames of the opening as it plays, side by side in one picture. node scripts/film.ts <out.png> [width] [height] [scheme] */
import { chromium } from "@playwright/test";

const [out = "film.png", w = "390", h = "664", scheme = "light"] = process.argv.slice(2);
const base = process.env.BASE ?? "http://localhost:3000";
const browser = await chromium.launch();
const size = { width: Number(w), height: Number(h) };
const page = await browser.newPage({ viewport: size, colorScheme: scheme as "light" | "dark" });
await page.goto(base);
const start = Date.now();
const frames: string[] = [];
for (const at of [500, 1500, 2600, 4200, 5400, 6700, 8100, 9200]) {
  await page.waitForTimeout(Math.max(0, at - (Date.now() - start)));
  frames.push((await page.screenshot()).toString("base64"));
}
const sheet = await browser.newPage({ viewport: { width: (size.width + 10) * 4, height: (size.height + 10) * 2 } });
await sheet.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap;gap:10px;background:#888">${frames.map((f) => `<img src="data:image/png;base64,${f}">`).join("")}`);
await sheet.screenshot({ path: out });
await browser.close();
