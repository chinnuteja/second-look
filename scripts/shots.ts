/**
 * Screenshots of every screen and state, phone and desktop, light and dark.
 *   node scripts/shots.ts <folder>     BASE=http://localhost:3000  ONLY=home,390-dark  FULL=0
 */
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";
import { exampleRejections } from "../data/example.ts";
import { addDays, localToday } from "../engine/index.ts";

const folder = process.argv[2] ?? "screenshots";
const base = process.env.BASE ?? "http://localhost:3000";
const only = process.env.ONLY?.split(",");
const today = localToday();

const own = {
  from: "try",
  evidence: { id: "news-1", kind: "final_round", on: addDays(today, -6), detail: "reached a final round, with interviews on event pipelines" },
  rejection: {
    id: "own-1", title: "Backend Engineer", company: "Parcelwise", location: "Chicago, IL", workplace: null, appliedOn: addDays(today, -60), rejectedOn: addDays(today, -45),
    hadInterview: false, rejectionSource: "You told us", listing: { readable: true, runs: [{ from: addDays(today, -70) }], checkedOn: today },
    post: "What you bring\n- You have run event pipelines that many teams depend on\n- 2+ years of backend experience\n- You write clearly for people who are not engineers",
  },
};
const me = { name: "Sam Reed", years: 3, places: ["Chicago"], openToRemote: true, workCountries: ["US"] };
const saved = (s: object) => (page: Page) => page.addInitScript((v) => localStorage.setItem("second-look", v), JSON.stringify({ version: 1, news: ["final-round"], ...s }));
const press = (name: string) => async (page: Page) => page.getByRole("button", { name }).first().click();
const reasonFor = (id: string) => exampleRejections(today).some((r) => r.id === id);

const screens: Record<string, { path: string; before?: (p: Page) => unknown; after?: (p: Page) => unknown }> = {
  home: { path: "/" },
  "home-none": { path: "/", before: saved({ news: ["internship"] }) },
  "home-one": { path: "/", before: saved({ news: ["shipped"] }) },
  "home-many": { path: "/", before: saved({ news: ["permit", "moved"] }) },
  news: { path: "/", after: press("Change what’s new") },
  case: { path: "/case/halden" },
  seat: { path: "/case/lampwick" },
  "seat-reopened": { path: "/case/lampwick", before: saved({ approvals: { lampwick: { on: today, message: "Hi Lampwick team,\n\nI saw that the job was posted again. I am still interested.\n\nThank you,\nMeera Iyer" } } }) },
  reopened: { path: "/case/halden", before: saved({ approvals: { halden: { on: today, message: "Hi Halden team,\n\nSince I applied, I reached a final round for a similar role.\n\nThank you,\nDana Okoro" } } }) },
  "leave-it": { path: "/case/linnet" },
  try: { path: "/try" },
  "try-errors": { path: "/try", after: press("Take a second look") },
  "your-call": { path: "/try?case=own-1", before: saved({ me, own: [own] }) },
  tsenta: { path: "/tsenta" },
  nothing: { path: "/nothing-here" },
};
if (!reasonFor("halden") || !reasonFor("linnet")) throw new Error("The example no longer has the jobs these shots use.");

mkdirSync(folder, { recursive: true });
const browser = await chromium.launch();
const jobs = Object.entries(screens).flatMap(([name, screen]) =>
  ([[390, 844], [1440, 900]] as const).flatMap(([width, height]) =>
    (["light", "dark"] as const).map((colorScheme) => async () => {
      const file = `${name}-${width}-${colorScheme}`;
      if (only && !only.some((o) => file === o || name === o || file.endsWith(o))) return;
      const context = await browser.newContext({ viewport: { width, height }, colorScheme, deviceScaleFactor: width === 390 ? 2 : 1, reducedMotion: "reduce" });
      const page = await context.newPage();
      page.on("console", (m) => m.type() === "error" && !/404/.test(m.text()) && console.log(file, "console:", m.text()));
      page.on("pageerror", (e) => console.log(file, "error:", e.message));
      await screen.before?.(page);
      await page.goto(base + screen.path, { waitUntil: "networkidle" });
      const skip = page.getByRole("button", { name: "Skip" });
      if (await skip.isVisible().catch(() => false)) await skip.click();
      // Drawings further down wait until they are seen.
      for (const el of await page.locator("main section").all()) await el.scrollIntoViewIfNeeded();
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(400);
      await screen.after?.(page);
      await page.waitForTimeout(300);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (wide > 0) console.log(file, `scrolls sideways by ${wide}px`);
      await page.screenshot({ path: `${folder}/${file}.png`, fullPage: process.env.FULL !== "0" });
      await context.close();
    }),
  ),
);
await Promise.all(Array.from({ length: 6 }, async () => { for (let job = jobs.shift(); job; job = jobs.shift()) await job(); }));
await browser.close();
