"use client";

import { review, reviewCase, type CaseReview, type Day, type Judgement, type Person, type Review } from "@/engine";
import type { OwnCase, State } from "./store";

const ownApprovals = (state: State) => {
  const mine = new Set(state.own.map((o) => o.rejection.id));
  return Object.fromEntries(Object.entries(state.approvals).filter(([id]) => mine.has(id)));
};

/** The visitor's own cases go through the same engine, each with its own news. */
export function reviewOwn(own: OwnCase, me: Person, state: State, today: Day): CaseReview {
  return review([own.rejection], {
    person: me, today, evidence: own.evidence ? [own.evidence] : [], judgement: () => own.judgement, approvals: ownApprovals(state),
  }).cases[0]!;
}

export function reviewImported(state: State, me: Person, today: Day): Review {
  const cases = state.own.filter((o) => o.from === "tsenta");
  const byId = new Map(cases.map((o) => [o.rejection.id, o]));
  return review(
    cases.map((o) => o.rejection).sort((a, b) => a.appliedOn.localeCompare(b.appliedOn)),
    {
      person: me, today, evidence: cases[0]?.evidence ? [cases[0].evidence] : [], approvals: ownApprovals(state),
      judgement: (id) => byId.get(id)?.judgement,
    },
  );
}

export const needsReading = (own: OwnCase, me: Person, today: Day): boolean =>
  reviewCase(own.rejection, { person: me, today, evidence: own.evidence ? [own.evidence] : [], judgement: () => own.judgement }).verdict.kind === "your_call";

/** Ask the server to read one post. "failed" is said out loud, never papered over. */
export async function readWithAi(own: OwnCase): Promise<Judgement | "failed"> {
  if (!own.rejection.post || !own.evidence) return "failed";
  try {
    const res = await fetch("/api/judge", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "own", title: own.rejection.title, post: own.rejection.post, evidence: { ...own.evidence, keepPrivate: undefined } }),
    });
    return res.ok ? ((await res.json()) as { judgement: Judgement }).judgement : "failed";
  } catch {
    return "failed";
  }
}
