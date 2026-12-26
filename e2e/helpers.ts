import { test as base, expect, type Page } from "@playwright/test";

/** Every test also fails on a console error, a page error or a page that scrolls sideways. */
export const test = base.extend<{ quiet: void }>({
  quiet: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && problems.push(m.text()));
      page.on("pageerror", (e) => problems.push(e.message));
      await use();
      expect(problems).toEqual([]);
      if (!page.isClosed()) expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    },
    { auto: true },
  ],
});
export { expect };

export const POST = [
  "We move parcels across the Midwest.",
  "Location: Chicago, IL",
  "What you bring",
  "- You have run event pipelines that many teams depend on",
  "- 2+ years of backend experience",
  "- You write clearly for people who are not engineers",
].join("\n");

const iso = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toLocaleDateString("en-CA");

export async function fillTry(page: Page, { title = "Backend Engineer", post = POST, place = "Chicago", open = "Yes", interview = "No" } = {}) {
  await page.goto("/try");
  await page.getByRole("button", { name: "Paste the text instead" }).click();
  await page.getByLabel("Job title").fill(title);
  await page.getByLabel("Company", { exact: true }).fill("Parcelwise");
  await page.getByLabel("The job post").fill(post);
  await page.getByRole("group", { name: "Is it still open?" }).getByRole("radio", { name: open, exact: true }).check();
  await page.getByLabel("You applied").fill(iso(60));
  await page.getByLabel("They said no").fill(iso(45));
  await page.getByRole("group", { name: /interview you/ }).getByRole("radio", { name: interview, exact: true }).check();
  await page.getByLabel("Since then, I…").fill("reached a final round, with interviews on event pipelines");
  await page.getByLabel("Which company? (optional)").fill("Zephyrine");
  await page.getByLabel("When was it?").fill(iso(5));
  await page.getByLabel("Where can you work from?").fill(place);
  await page.getByLabel(/Years of experience/).fill("3");
  await page.getByLabel(/without sponsorship/).selectOption("US");
  await page.getByLabel("Your name (optional)").fill("Sam Reed");
  await page.getByRole("button", { name: "Take a second look" }).click();
}
