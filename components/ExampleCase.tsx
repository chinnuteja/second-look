"use client";

import Link from "next/link";
import { person } from "@/data/example";
import { worthReopening, type Day } from "@/engine";
import { useExample } from "@/lib/example";
import { update, useStore, useToday } from "@/lib/store";
import { CaseView } from "./CaseView";
import s from "./ExampleCase.module.css";

const without = <T,>(record: Record<string, T>, key: string): Record<string, T> => {
  const { [key]: _, ...rest } = record;
  return rest;
};

export function ExampleCase({ id, today: serverToday }: { id: string; today: Day }) {
  const today = useToday(serverToday);
  const { review } = useExample(today);
  const state = useStore();
  const found = review.cases.find((c) => c.rejection.id === id);
  if (!found) return null;
  const other = worthReopening(review).find((c) => c.verdict.kind === "reopen" && c.rejection.id !== id);

  return (
    <CaseView
      review={found}
      person={person}
      today={today}
      approval={state.approvals[id]}
      draft={state.drafts[id]}
      onDraft={(text) => update((st) => ({ drafts: text === null ? without(st.drafts, id) : { ...st.drafts, [id]: text } }))}
      onApprove={(message) => update((st) => ({ approvals: { ...st.approvals, [id]: { on: today, message } } }))}
      onUndo={() => update((st) => ({ approvals: without(st.approvals, id) }))}
      onConfirm={(check, yes) => update((st) => ({ answers: { ...st.answers, [id]: { ...st.answers[id], [check]: yes } } }))}
      onChooseLine={(quote) =>
        found.evidence &&
        update((st) => ({
          judgements: {
            ...st.judgements,
            [found.evidence!.id]: {
              ...st.judgements[found.evidence!.id],
              [id]: quote
                ? { result: "relevant", quote, reason: "You said your news answers this line.", by: "you" }
                : { result: "not_relevant", quote: null, reason: "You said none of the lines fit your news.", by: "you" },
            },
          },
        }))
      }
      nextUp={
        other ? (
          <>
            <p>One more is worth reopening this week</p>
            <Link href={`/case/${other.rejection.id}`}>
              {other.rejection.title}, {other.rejection.company}
            </Link>
          </>
        ) : (
          <p>That’s everything for this week. The rest can stay closed.</p>
        )
      }
      renderBack={
        <p className={s.back}>
          <Link href="/">
            <svg viewBox="0 0 16 12" width="16" height="12" aria-hidden="true">
              <path d="M7 1L2 6l5 5M2 6h14" fill="none" stroke="currentColor" strokeWidth="1.75" />
            </svg>
            All {review.cases.length} rejections
          </Link>
        </p>
      }
    />
  );
}
