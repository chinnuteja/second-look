"use client";

import { useMemo } from "react";
import { exampleEvidence, exampleRejections, person } from "@/data/example";
import { savedJudgement } from "@/data/saved-judgements";
import { review, withAnswer, type CheckId, type Day, type Evidence, type Review } from "@/engine";
import { useStore, type State } from "./store";

export interface Example {
  review: Review;
  evidence: Evidence[];
  /** Every piece of news on offer, on or off. */
  all: Evidence[];
}

/** The example, checked again by the engine whenever anything changes. */
type Matters = Pick<State, "news" | "ownNews" | "approvals" | "judgements" | "answers">;

export function runExample(state: Matters, today: Day): Example {
  const rejections = exampleRejections(today).map((r) =>
    Object.entries(state.answers[r.id] ?? {}).reduce((x, [check, yes]) => withAnswer(x, check as CheckId, yes), r),
  );
  const byId = new Map(rejections.map((r) => [r.id, r]));
  const all = [...exampleEvidence(today), ...state.ownNews];
  const evidence = all.filter((e) => state.news.includes(e.id));
  return {
    all,
    evidence,
    review: review(rejections, {
      person,
      today,
      evidence,
      approvals: Object.fromEntries(Object.entries(state.approvals).filter(([id]) => byId.has(id))),
      judgement: (id, e) => state.judgements[e.id]?.[id] ?? savedJudgement(byId.get(id)!, e.id),
    }),
  };
}

export function useExample(today: Day): Example {
  // Drafts are left out on purpose: typing a message must not check 84 jobs again on every key.
  const { news, ownNews, approvals, judgements, answers } = useStore();
  return useMemo(() => runExample({ news, ownNews, approvals, judgements, answers }, today), [news, ownNews, approvals, judgements, answers, today]);
}
