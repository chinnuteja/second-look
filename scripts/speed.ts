/** First visit on a mid-range Android phone: slow 4G and a processor four times slower. BASE=http://localhost:3000 node scripts/speed.ts */
import { chromium } from "@playwright/test";
const browser = await chromium.launch();
for (const path of ["/", "/case/halden", "/try", "/tsenta"]) {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1_600_000 / 8, uploadThroughput: 750_000 / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  let bytes = 0;
  cdp.on("Network.loadingFinished", (e) => (bytes += e.encodedDataLength));
  await page.addInitScript(() => {
    const w = window as unknown as { m: { lcp: number; cls: number; block: number } };
    w.m = { lcp: 0, cls: 0, block: 0 };
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (w.m.lcp = e.startTime))).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (w.m.cls += (e as unknown as { value: number }).value))).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (w.m.block += Math.max(0, e.duration - 50)))).observe({ type: "longtask", buffered: true });
  });
  await page.goto((process.env.BASE ?? "http://localhost:3000") + path, { waitUntil: "load" });
  await page.waitForTimeout(path === "/" ? 9_000 : 2_500);
  const m = await page.evaluate(() => (window as unknown as { m: { lcp: number; cls: number; block: number } }).m);
  console.log(path.padEnd(14), `largest paint ${(m.lcp / 1000).toFixed(2)}s, blocked ${Math.round(m.block)}ms, layout shift ${m.cls.toFixed(3)}, ${Math.round(bytes / 1024)} KB`);
  await page.context().close();
}
await browser.close();
