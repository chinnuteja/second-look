/** Draws app/opengraph-image.png from the engine's own answer. Run it again if the example changes: node scripts/share-image.ts */
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { exampleEvidence, exampleRejections, person } from "../data/example.ts";
import { savedJudgement } from "../data/saved-judgements.ts";
import { daysBetween, localToday, review, worthReopening } from "../engine/index.ts";

const today = localToday();
const rejections = exampleRejections(today);
const byId = new Map(rejections.map((r) => [r.id, r]));
const result = review(rejections, { person, today, evidence: exampleEvidence(today).filter((e) => e.id === "final-round"), judgement: (id, e) => savedJudgement(byId.get(id)!, e.id) });
const back = worthReopening(result);
const start = rejections[0]!.appliedOn;
const x = (day: string) => (daysBetween(start, day) / (daysBetween(start, today) + 4)) * 100;
const lit = new Set(back.map((c) => c.rejection.id));

let top = 0;
const rows = result.cases.map(({ rejection: r, window }) => {
  const up = lit.has(r.id);
  const height = up ? 40 : 5.1;
  const y = top + (up ? 7 : 0);
  top += height + (up ? 14 : 0);
  const bar = (from: number, to: number, css: string) => `<i style="left:${from}%;width:${to - from}%;${css}"></i>`;
  const after = r.listing.runs.map((run) => [run.from > r.rejectedOn ? run.from : r.rejectedOn, run.to ?? today] as const).filter(([a, b]) => b > a);
  return `<div style="top:${y}px;height:${height}px">${
    up
      ? after.map(([a, b]) => bar(x(a), x(b), "inset-block:0;background:#d3dcd4")).join("") +
        bar(x(r.appliedOn), x(window!.from), "top:18px;height:5px;background:#14272a") +
        bar(x(window!.from), x(today), "inset-block:0;background:#ffc42e;border:2px solid #14272a")
      : after.map(([a, b]) => bar(x(a), x(b), "top:2px;height:1px;background:#14272a;opacity:.35")).join("") + bar(x(r.appliedOn), x(r.rejectedOn), "top:1px;height:2.5px;background:#14272a;opacity:.8")
  }</div>`;
});

const font = (f: string) => `data:font/woff2;base64,${readFileSync(new URL(`../app/fonts/${f}.woff2`, import.meta.url)).toString("base64")}`;
const html = `<style>@font-face{font-family:B;src:url(${font("besley")});font-weight:400 900}@font-face{font-family:A;src:url(${font("atkinson")});font-weight:200 800}
body{margin:0;width:1200px;height:630px;background:#e6ebe5;color:#14272a;position:relative;overflow:hidden}
h1{position:absolute;left:64px;top:138px;width:560px;margin:0;font:400 76px/1.03 B;letter-spacing:-.03em}p{position:absolute;left:64px;font:400 27px/1.4 A;margin:0}
section{position:absolute;left:660px;right:64px;top:${(630 - top) / 2}px;height:${top}px}section div{position:absolute;left:0;right:0}i{position:absolute;box-sizing:border-box}</style>
<p style="top:62px;font-family:B;font-size:28px"><svg viewBox="0 0 30 12" width="42" height="17"><path d="M0 6h11M17 6h13" stroke="#14272a" stroke-width="2.5"/></svg>&nbsp; Second Look</p>
<h1>${rejections.length} rejections<br>go in.<br>${back.length} come back<br>to life.</h1><p style="top:510px">A rejection isn’t always final.</p><section>${rows.join("")}</section>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
writeFileSync(new URL("../app/opengraph-image.png", import.meta.url), await page.screenshot());
await browser.close();
