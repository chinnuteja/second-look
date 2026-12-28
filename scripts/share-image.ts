/** Draws app/opengraph-image.png from the engine's own answer. Run it again if the example changes: node scripts/share-image.ts */
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { exampleEvidence, exampleRejections, person } from "../data/example.ts";
import { savedJudgement } from "../data/saved-judgements.ts";
import { localToday, review, worthReopening } from "../engine/index.ts";

const today = localToday();
const rejections = exampleRejections(today);
const byId = new Map(rejections.map((r) => [r.id, r]));
const result = review(rejections, { person, today, evidence: exampleEvidence(today).filter((e) => e.id === "final-round"), judgement: (id, e) => savedJudgement(byId.get(id)!, e.id) });
const back = worthReopening(result);
const lit = new Set(back.map((c) => c.rejection.id));
const wall = result.cases.map(({ rejection: r }) => (lit.has(r.id) ? "<b><span>Not yet</span></b>" : "<i>No</i>")).join("");

const font = (f: string) => `data:font/woff2;base64,${readFileSync(new URL(`../app/fonts/${f}.woff2`, import.meta.url)).toString("base64")}`;
const html = `<style>@font-face{font-family:B;src:url(${font("besley")});font-weight:400 900}@font-face{font-family:A;src:url(${font("atkinson")});font-weight:200 800}
body{margin:0;width:1200px;height:630px;background:#14272a;color:#e8eee6;position:relative;overflow:hidden}
h1{position:absolute;left:60px;top:44px;margin:0;font:400 74px/1 B;letter-spacing:-.034em}p{position:absolute;margin:0}
section{position:absolute;inset:222px 44px 40px;display:grid;grid-template:repeat(7,1fr)/repeat(12,minmax(0,1fr));font:400 36px/1 B;letter-spacing:-.03em}
b{font-size:30px}i,b{display:grid;place-items:center;font-weight:400;font-style:normal}i{opacity:.3}b{color:#14272a;justify-content:center;z-index:1}
b span{padding:9px 12px 12px;background:#ffc42e;box-shadow:0 0 70px #ffc42e66;white-space:nowrap}</style>
<h1>A rejection isn’t<br>always final.</h1>
<p style="right:60px;top:52px;font:400 24px B"><svg viewBox="0 0 30 12" width="36" height="15"><path d="M0 6h11M17 6h13" stroke="#e8eee6" stroke-width="2.5"/></svg>&nbsp; Second Look</p>
<p style="right:60px;top:122px;font:400 24px/1.35 A;text-align:right;color:#a9bcb6">${rejections.length} companies said no.<br>${back.length} are worth a second look.</p><section>${wall}</section>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
writeFileSync(new URL("../app/opengraph-image.png", import.meta.url), await page.screenshot());
await browser.close();
