import { describe, expect, it } from "vitest";
import { exampleEvidence, exampleRejections, person } from "../data/example.ts";
import { SAVED, savedJudgement } from "../data/saved-judgements.ts";
import { addDays, composeMessage, countWords, daysBetween, factsFor, readMessage, readPost, review, steps, worthReopening } from "../engine/index.ts";

const run = (today: string, ids: string[]) => {
  const rejections = exampleRejections(today);
  const byId = new Map(rejections.map((r) => [r.id, r]));
  return review(rejections, {
    person, today,
    evidence: exampleEvidence(today).filter((e) => ids.includes(e.id)),
    judgement: (id, e) => savedJudgement(byId.get(id)!, e.id),
  });
};
const today = "2026-12-26";
const ids = (r: ReturnType<typeof run>) => worthReopening(r).map((c) => c.rejection.id);
const EVERY = exampleEvidence(today).map((e) => e.id);
const COMBOS = Array.from({ length: 2 ** EVERY.length - 1 }, (_, n) => EVERY.filter((_, i) => (n + 1) & (1 << i)));

describe("the example", () => {
  it("is 84 rejections across about ten weeks", () => {
    const all = exampleRejections(today);
    expect(all).toHaveLength(84);
    expect(new Set(all.map((r) => r.id)).size).toBe(84);
    const days = all.map((r) => daysBetween(r.appliedOn, today));
    expect(Math.max(...days) - Math.min(...days)).toBeGreaterThan(55);
    expect(Math.max(...days)).toBeLessThan(80);
  });
  it("84 go in, 2 come back, and the engine says so", () => {
    const r = run(today, ["final-round"]);
    expect(ids(r)).toEqual(["halden", "pell-and-rowan"]);
    expect(steps(r).at(-1)!.remaining).toBe(2);
    expect(steps(r).map((s) => s.reason)).toEqual(expect.arrayContaining(["closed", "level", "location", "permission", "unrelated", "unchecked"]));
  });
  it("different news gives different answers", () => {
    expect(ids(run(today, ["shipped"]))).toEqual(["tidewell"]);
    expect(ids(run(today, ["internship"]))).toEqual([]);
    expect(ids(run(today, ["moved"]))).toEqual(["bobbin", "rookery"]);
    expect(ids(run(today, ["permit"]))).not.toEqual(ids(run(today, ["moved"])));
  });
  it("tells the same story on any day, leap years and year ends included", () => {
    for (const day of ["2027-01-01", "2028-02-29", "2027-03-14", addDays(today, 200)]) {
      expect(ids(run(day, ["final-round"]))).toEqual(["halden", "pell-and-rowan"]);
    }
  });
  it.each(COMBOS.map((c) => [c.join(" + "), c]))("has an answer for every case with %s", (_, combo) => {
    const r = run(today, combo as string[]);
    expect(r.cases.filter((c) => c.verdict.kind === "your_call")).toHaveLength(0);
    expect(worthReopening(r).length).toBeLessThanOrEqual(2);
    for (const c of r.cases.filter((c) => c.verdict.kind === "reopen" || c.verdict.kind === "next_week")) {
      const { body } = composeMessage(c, person);
      expect(countWords(body)).toBeLessThanOrEqual(90);
      expect(readMessage(body, factsFor(c, person), c.evidence!.keepPrivate).filter((s) => s.concern)).toEqual([]);
    }
  });
  it("keeps every saved quote honest", () => {
    const byId = new Map(exampleRejections(today).map((r) => [r.id, r]));
    for (const [evidence, answers] of Object.entries(SAVED)) {
      for (const [id, raw] of Object.entries(answers)) expect(savedJudgement(byId.get(id)!, evidence)!.result).toBe(raw.result);
    }
  });
  it("contains a post that tries to instruct an AI, and ignores it", () => {
    const linnet = exampleRejections(today).find((r) => r.id === "linnet")!;
    expect(readPost(linnet.post, linnet.location, linnet.workplace).ignoredInstructions).toHaveLength(1);
  });
});
