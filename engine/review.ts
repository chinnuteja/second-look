import {
  checkContacted, checkInterview, checkLevel, checkLocation, checkOpen, checkPermission, checkTiming, isOpen, seatOpenAgain,
} from "./checks.ts";
import { daysBetween, latest } from "./dates.ts";
import { findPlaces } from "./places.ts";
import { readPost, type PostFacts } from "./read-post.ts";
import type {
  Approval, CaseReview, Check, CheckId, Day, Evidence, Judgement, JudgementLookup, LeaveReason,
  OpenWindow, Person, Rejection, Review, Verdict,
} from "./types.ts";

export const WEEKLY_LIMIT = 2;

/** A move or a new permit changes who the person is, so it is applied before checking. */
const isProfileChange = (e: Evidence) => e.kind === "new_location" || e.kind === "work_permission";

export function personWith(person: Person, evidence: Evidence[]): Person {
  return evidence.reduce<Person>((p, e) => {
    if (!e.value) return p;
    if (e.kind === "new_location") return { ...p, places: [...p.places, e.value] };
    if (e.kind === "work_permission") return { ...p, workCountries: [...p.workCountries, e.value] };
    return p;
  }, person);
}

/** Plain facts need no AI: did this change turn a "no" in the post into a "yes"? */
function judgeProfileChange(e: Evidence, r: Rejection, facts: PostFacts, before: Person): Judgement {
  const check = e.kind === "new_location" ? checkLocation : checkPermission;
  const [was, now] = [check(r, facts, before), check(r, facts, personWith(before, [e]))];
  if (was.result !== "pass" && now.result === "pass") {
    return {
      result: "relevant",
      quote: (e.kind === "new_location" ? r.location : was.quote) ?? null,
      reason:
        was.result === "unknown"
          ? "This was unclear before. Now it is settled."
          : e.kind === "new_location"
            ? "Where you live was in the way. Now it isn’t."
            : "Sponsorship was in the way. Now it isn’t.",
      by: "rule",
    };
  }
  return {
    result: "not_relevant",
    quote: null,
    reason: e.kind === "new_location" ? "Where you live was never the problem here." : "Work permission was never the problem here.",
    by: "rule",
  };
}

const REASON: Record<Exclude<CheckId, "relevance">, LeaveReason> = {
  open: "closed",
  interview: "interviewed",
  location: "location",
  permission: "permission",
  level: "level",
  timing: "timing",
  contacted: "contacted",
};

const JUDGE_SOURCE: Record<Judgement["by"], string> = {
  ai: "Read by AI just now. The quote was checked against the post",
  saved: "Read by AI in advance. The quote was checked against the post",
  you: "You chose this line",
  rule: "The job post, and what you told us",
};

/** Nobody needs to judge if they fit this job. The company already did, all the way to the last round. */
const KNOWN: Judgement = { result: "relevant", quote: null, reason: "They have already interviewed you for this exact job.", by: "rule" };

export interface Situation {
  person: Person;
  evidence: Evidence[];
  today: Day;
  judgement: JudgementLookup;
  approvals?: Record<string, Approval>;
}

function relevanceCheck(judgement: Judgement | null, pending: boolean): Check {
  const id = "relevance" as const;
  if (judgement?.result === "relevant") {
    return { id, result: "pass", finding: judgement.reason, source: JUDGE_SOURCE[judgement.by], ...(judgement.quote ? { quote: judgement.quote } : {}) };
  }
  if (pending) return { id, result: "unknown", finding: "Nobody has judged yet if your news fits this job.", source: "Waiting for you" };
  if (judgement) return { id, result: "fail", finding: judgement.reason, source: JUDGE_SOURCE[judgement.by].split(". ")[0]! };
  return { id, result: "skipped", finding: "Not needed. The answer was already clear.", source: "" };
}

/** Everything the engine thinks about one rejection, before the weekly limit. */
export function reviewCase(rejection: Rejection, s: Situation): CaseReview {
  const { evidence, today } = s;
  const facts = readPost(rejection.post, rejection.location, rejection.workplace);
  const fresh = evidence.filter((e) => e.on > rejection.rejectedOn);
  const person = personWith(s.person, fresh);
  const approval = s.approvals?.[rejection.id];
  // Once a message is approved, the reason for it stands, even if the job closes again.
  const seat = seatOpenAgain(rejection, approval?.on ?? today);

  const plain = [
    checkOpen(rejection, today),
    checkInterview(rejection, seat),
    checkLocation(rejection, facts, person),
    checkPermission(rejection, facts, person),
    checkLevel(rejection, facts, person),
    checkTiming(rejection, evidence, seat),
    checkContacted(rejection),
  ];

  const failed = plain.find((c) => c.result === "fail");
  const unclear = plain.find((c) => c.result === "unknown");
  const base = { rejection, evidence: null, seat: null, judgement: null, window: null, ignoredInstructions: facts.ignoredInstructions };

  if ((failed || unclear) && !approval) {
    const verdict: Verdict = { kind: "leave", reason: failed ? REASON[failed.id as keyof typeof REASON] : "unchecked" };
    return { ...base, verdict, checks: [...plain, relevanceCheck(null, false)] };
  }

  if (seat) {
    return {
      ...base, seat, judgement: KNOWN, checks: [...plain, relevanceCheck(KNOWN, false)],
      window: openWindow(rejection, seat.againOn, today),
      verdict: approval ? { kind: "reopened", on: approval.on } : { kind: "reopen" },
    };
  }

  const judged = fresh.map((e) => ({
    e,
    j: isProfileChange(e)
      ? judgeProfileChange(e, rejection, facts, personWith(s.person, fresh.filter((o) => o !== e)))
      : s.judgement(rejection.id, e),
  }));
  const relevant = judged.find(({ j }) => j?.result === "relevant");
  const pending = judged.find(({ j }) => !j);
  const chosen = relevant ?? pending ?? judged.find(({ j }) => j?.result === "unsure") ?? judged.find(({ e }) => !isProfileChange(e)) ?? judged[0];
  const judgement = chosen?.j ?? null;
  const result = {
    ...base,
    evidence: chosen?.e ?? null,
    judgement,
    checks: [...plain, relevanceCheck(judgement, Boolean(!relevant && pending))],
    window: chosen && (relevant || pending) ? openWindow(rejection, chosen.e.on, today) : null,
  };

  const verdict: Verdict = approval
    ? { kind: "reopened", on: approval.on }
    : relevant
      ? { kind: "reopen" }
      : pending
        ? { kind: "your_call" }
        : { kind: "leave", reason: "unrelated" };
  return { ...result, verdict };
}

export function openWindow({ listing, rejectedOn }: Rejection, changedOn: Day, today: Day): OpenWindow | null {
  const run = listing.runs.at(-1);
  if (!run || !isOpen(listing, today)) return null;
  return {
    from: latest(run.from, changedOn, rejectedOn),
    to: today,
    ...(listing.closesOn ? { closesOn: listing.closesOn } : {}),
  };
}

/** Soonest deadline first, then the most recent rejection: the ones that can't wait. */
const byUrgency = (a: CaseReview, b: CaseReview) =>
  (a.window?.closesOn ?? "9999").localeCompare(b.window?.closesOn ?? "9999") ||
  b.rejection.rejectedOn.localeCompare(a.rejection.rejectedOn) ||
  a.rejection.id.localeCompare(b.rejection.id);

/** Every rejection, checked again. */
export function review(rejections: Rejection[], situation: Situation): Review {
  const { today, approvals = {} } = situation;
  const cases = rejections.map((r) => reviewCase(r, situation));
  const used = Object.values(approvals).filter((a) => daysBetween(a.on, today) < 7).length;
  const places = Math.max(0, WEEKLY_LIMIT - used);
  for (const c of cases.filter((c) => c.verdict.kind === "reopen").sort(byUrgency).slice(places)) {
    c.verdict = { kind: "next_week" };
  }
  return { today, cases };
}

export const worthReopening = ({ cases }: Review): CaseReview[] =>
  cases.filter((c) => c.verdict.kind === "reopen" || c.verdict.kind === "reopened").sort(byUrgency);

/** The order we rule things out in, which is also the order we show. */
export const LEAVE_ORDER: LeaveReason[] = [
  "closed", "interviewed", "location", "permission", "level", "timing", "contacted", "unchecked", "unrelated",
];

export interface Step {
  reason: LeaveReason;
  cases: CaseReview[];
  /** How many are left once this reason has been applied. */
  remaining: number;
}

/** The subtraction: all of them, minus one reason at a time. */
export function steps({ cases }: Review): Step[] {
  let remaining = cases.length;
  return LEAVE_ORDER.flatMap((reason) => {
    const out = cases.filter((c) => c.verdict.kind === "leave" && c.verdict.reason === reason);
    if (out.length === 0) return [];
    remaining -= out.length;
    return [{ reason, cases: out, remaining }];
  });
}

/** Which job and evidence pairs still need someone to judge relevance. */
export const needsJudgement = ({ cases }: Review): Array<{ rejectionId: string; evidence: Evidence }> =>
  cases.flatMap((c) => (c.verdict.kind === "your_call" && c.evidence ? [{ rejectionId: c.rejection.id, evidence: c.evidence }] : []));

/** The person knows something the post didn't say. Their word goes in as a fact, marked as theirs. */
export function withAnswer(r: Rejection, check: CheckId, yes: boolean): Rejection {
  if (check === "interview") return { ...r, hadInterview: !yes, ...(yes ? { finalRound: false } : {}), rejectionSource: "You told us" };
  if (check !== "open" && check !== "location" && check !== "permission" && check !== "level") return r;
  const listing = check === "open" && yes && !r.listing.runs.length ? { ...r.listing, readable: true, runs: [{ from: r.appliedOn }] } : r.listing;
  return { ...r, listing, confirmed: { ...r.confirmed, [check]: yes } };
}

/** Turn what someone typed into the end of "Since then, I ...". */
export function tidyDetail(input: string): string {
  const text = input.replace(/\s+/g, " ").trim().replace(/^(since then,?\s*)?i(?:['’]ve| have)?\s+/i, "").replace(/[.!\s]+$/, "");
  return /^[A-Z][a-z]/.test(text) && findPlaces(text.split(" ")[0]!).length === 0 ? text[0]!.toLowerCase() + text.slice(1) : text;
}
