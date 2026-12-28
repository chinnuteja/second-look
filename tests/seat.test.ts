import { describe, expect, it } from "vitest";
import { seatPerson, seatRejections } from "../data/example-seat.ts";
import { exampleRejections } from "../data/example.ts";
import {
  addDays, composeMessage, countWords, factsFor, readMessage, review, reviewCase, steps, worthReopening,
  type Evidence, type Listing, type Rejection, type Situation,
} from "../engine/index.ts";

const today = "2026-06-15";
const back = (n: number) => addDays(today, -n);
const person = { name: "Meera Iyer", years: 3, places: ["Bengaluru"], openToRemote: true, workCountries: ["IN"] };
const listing = (over: Partial<Listing> = {}): Listing => ({
  readable: true, runs: [{ from: back(100), to: back(60) }, { from: back(6) }], checkedOn: today, ...over,
});
const job = (over: Partial<Rejection> = {}): Rejection => ({
  id: "job", title: "Backend Engineer", company: "Lampwick", location: "Bengaluru, India", workplace: "hybrid",
  post: "What we are looking for\n- 3+ years of professional software experience", listing: listing(),
  appliedOn: back(96), rejectedOn: back(62), hadInterview: true, finalRound: true, rejectionSource: "Their email", ...over,
});
const look = (r: Rejection, over: Partial<Situation> = {}) => reviewCase(r, { person, evidence: [], today, judgement: () => undefined, ...over });

describe("the seat is open again", () => {
  it("comes back with no news at all, because the job is what changed", () => {
    const c = look(job());
    expect(c.verdict).toEqual({ kind: "reopen" });
    expect(c.seat).toEqual({ againOn: back(6), closedOn: back(60) });
    expect(c.evidence).toBeNull();
    expect(c.window).toEqual({ from: back(6), to: today });
    expect(c.checks.every((k) => k.result === "pass")).toBe(true);
  });
  it("counts a job that is up again when we never saw it close", () => {
    expect(look(job({ listing: listing({ runs: [{ from: back(6) }] }) })).seat).toEqual({ againOn: back(6) });
  });
  it.each<[string, Partial<Rejection>, string]>([
    ["an interview that was not the last round", { finalRound: false }, "interviewed"],
    ["a job that never came back", { listing: listing({ runs: [{ from: back(100), to: back(60) }] }) }, "closed"],
    ["a job that came back and closed again", { listing: listing({ runs: [{ from: back(100), to: back(60) }, { from: back(20), to: back(2) }] }) }, "closed"],
    ["a job that never came down", { listing: listing({ runs: [{ from: back(100) }] }) }, "interviewed"],
    ["a job posted again within days: they were still looking", { listing: listing({ runs: [{ from: back(100), to: back(61) }, { from: back(55) }] }) }, "interviewed"],
    ["someone who already wrote back", { contactedAgainOn: back(3) }, "contacted"],
    ["a job in another city", { location: "Pune, India", post: "Office in Pune\n- 3+ years of experience" }, "location"],
  ])("leaves %s", (_, over, reason) => expect(look(job(over)).verdict).toEqual({ kind: "leave", reason }));

  it("needs no AI, even when there is news as well", () => {
    const news: Evidence = { id: "n", kind: "shipped_project", on: back(3), detail: "shipped a tool that finds slow queries" };
    const c = look(job(), { evidence: [news], judgement: () => { throw new Error("nobody should be asked"); } });
    expect(c.seat).not.toBeNull();
    expect(c.evidence).toBeNull();
  });
  it("still fills one of the two places in a week", () => {
    const three = ["a", "b", "c"].map((id) => job({ id }));
    const kinds = review(three, { person, evidence: [], today, judgement: () => undefined }).cases.map((c) => c.verdict.kind);
    expect(kinds.sort()).toEqual(["next_week", "reopen", "reopen"]);
  });
  it("keeps the approved message when the job closes again", () => {
    const closed = job({ listing: listing({ closesOn: back(1) }) });
    const c = look(closed, { approvals: { job: { on: back(3), message: "Hi" } } });
    expect(c.verdict).toEqual({ kind: "reopened", on: back(3) });
    expect(() => composeMessage(c, person)).not.toThrow();
  });
});

describe("the message for a seat", () => {
  const c = look(job());
  const read = (text: string) => readMessage(text, factsFor(c, person)).flatMap((s) => (s.concern ? [s.concern.kind] : []));
  it("is short, and every claim in it has a fact", () => {
    const { body } = composeMessage(c, person);
    expect(countWords(body)).toBeLessThan(90);
    expect(read(body)).toEqual([]);
    expect(body).toContain("reached the final round");
  });
  it("never guesses at why the job is back", () => {
    expect(composeMessage(c, person).body).not.toMatch(/join|declin|first choice|other candidate/i);
    for (const line of ["I heard the person you chose never joined.", "I heard they didn’t show up.", "I guess your first choice backed out.", "Did they turn the offer down, or did it fall through? They declined your offer."]) {
      expect(read(line)).toContain("guess");
    }
  });
});

describe("the second example", () => {
  const run = (day: string) => review(seatRejections(day), { person: seatPerson, today: day, evidence: [], judgement: () => undefined });
  it("36 go in, 1 comes back, on any day", () => {
    for (const day of ["2026-12-28", "2027-01-01", "2028-02-29", "2027-03-14"]) {
      const r = run(day);
      expect(r.cases).toHaveLength(36);
      expect(worthReopening(r).map((c) => c.rejection.id)).toEqual(["lampwick"]);
      expect(steps(r).at(-1)!.remaining).toBe(1);
    }
  });
  it("includes a last round that stayed filled, and a repost by a company they never met", () => {
    const by = new Map(run(today).cases.map((c) => [c.rejection.id, c]));
    expect(by.get("lanternfish")!.verdict).toEqual({ kind: "leave", reason: "closed" });
    expect(by.get("nightmarket")!.verdict).toEqual({ kind: "leave", reason: "timing" });
  });
  it("shares no id with the first example", () => {
    const ids = [...exampleRejections(today), ...seatRejections(today)].map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
