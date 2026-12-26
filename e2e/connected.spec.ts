import { expect, fillTry, test } from "./helpers";

test.use({ contextOptions: { reducedMotion: "reduce" } });
const rows = async () => (await (await fetch("http://127.0.0.1:3313/rows")).json()) as Array<{ id_hash: string; state: { own: unknown[] } }>;

test("the AI reads the post, the answer is saved on the server, and deleting removes it", async ({ page, context }) => {
  await fillTry(page, { title: "Pipeline Engineer" });
  await expect(page.getByRole("heading", { name: "Worth reopening" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("You chose this line yourself")).toHaveCount(0);
  await expect(page.getByText("“You have run event pipelines that many teams depend on”").first()).toBeVisible();
  const saved = () => rows().then((all) => all.filter((r) => JSON.stringify(r.state).includes("Pipeline Engineer")).length);
  await expect.poll(saved).toBe(1);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Worth reopening" })).toBeVisible();

  await page.getByRole("button", { name: "Delete my data" }).click();
  await expect(page.getByText("Deleted. Nothing is left.")).toBeVisible();
  expect(await saved()).toBe(0);
  expect((await context.cookies()).filter((c) => c.name.startsWith("second-look"))).toEqual([]);
});

test("a quote the AI made up is thrown out", async ({ page }) => {
  await fillTry(page, { title: "Invent a quote" });
  await expect(page.getByRole("heading", { name: "Leave it" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("A line that is not in the post at all")).toHaveCount(0);
});

test("when the AI fails it says so, and hands you the choice", async ({ page }) => {
  await fillTry(page, { title: "Make it fail" });
  await expect(page.getByText("so we won’t guess")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Which line does your news answer?" })).toBeVisible();
});

test("the Tsenta button appears once it is set up, and import needs a sign-in", async ({ page, request }) => {
  await page.goto("/try");
  await expect(page.getByRole("link", { name: "Connect Tsenta" })).toBeVisible();
  expect((await request.post("/api/tsenta/import")).status()).toBe(401);
  await page.goto("/api/tsenta/callback?code=x&state=forged");
  await expect(page).toHaveURL(/tsenta=failed/);
  await expect(page.getByText("Nothing was changed in your Tsenta account.")).toBeVisible();
});
