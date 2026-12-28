"use client";

import { useMemo } from "react";
import { exampleEvidence, exampleRejections, person } from "@/data/example";
import { seatPerson, seatRejections } from "@/data/example-seat";
import { savedJudgement } from "@/data/saved-judgements";
import { review, withAnswer, type CheckId, type Day, type Evidence, type Person, type Rejection, type Review } from "@/engine";
import { useStore, type State } from "./store";

export interface Example {
  person: Person;
  review: Review;
  evidence: Evidence[];
  /** Every piece of news on offer, on or off. */
  all: Evidence[];
}

/** The example, checked again by the engine whenever anything changes. */
type Matters = Pick<State, "news" | "ownNews" | "approvals" | "judgements" | "answers">;

const answered = (rejections: Rejection[], answers: State["answers"]): Rejection[] =>
  rejections.map((r) => Object.entries(answers[r.id] ?? {}).reduce((x, [check, yes]) => withAnswer(x, check as CheckId, yes), r));

/** Two examples share one store. Each looks only at its own. */
const approvalsFor = (rejections: Rejection[], approvals: State["approvals"]): State["approvals"] =>
  Object.fromEntries(rejections.flatMap(({ id }) => (approvals[id] ? [[id, approvals[id]]] : [])));

export function runExample(state: Matters, today: Day): Example {
  const rejections = answered(exampleRejections(today), state.answers);
  const byId = new Map(rejections.map((r) => [r.id, r]));
  const all = [...exampleEvidence(today), ...state.ownNews];
  const evidence = all.filter((e) => state.news.includes(e.id));
  return {
    person,
    all,
    evidence,
    review: review(rejections, {
      person,
      today,
      evidence,
      approvals: approvalsFor(rejections, state.approvals),
      judgement: (id, e) => state.judgements[e.id]?.[id] ?? savedJudgement(byId.get(id)!, e.id),
    }),
  };
}

/** The second example has no news on purpose: one of the jobs is what changed. */
export function runSeatExample(state: Pick<State, "approvals" | "answers">, today: Day): Example {
  const rejections = answered(seatRejections(today), state.answers);
  return {
    person: seatPerson,
    all: [],
    evidence: [],
    review: review(rejections, { person: seatPerson, today, evidence: [], approvals: approvalsFor(rejections, state.approvals), judgement: () => undefined }),
  };
}

export function useExample(today: Day): Example {
  // Drafts are left out on purpose: typing a message must not check 84 jobs again on every key.
  const { news, ownNews, approvals, judgements, answers } = useStore();
  return useMemo(() => runExample({ news, ownNews, approvals, judgements, answers }, today), [news, ownNews, approvals, judgements, answers, today]);
}

export function useSeatExample(today: Day): Example {
  const { approvals, answers } = useStore();
  return useMemo(() => runSeatExample({ approvals, answers }, today), [approvals, answers, today]);
}
