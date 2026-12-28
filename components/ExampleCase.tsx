"use client";

import Link from "next/link";
import { worthReopening, type Day } from "@/engine";
import { useExample, useSeatExample } from "@/lib/example";
import { update, useStore, useToday } from "@/lib/store";
import { BackLink } from "./BackLink";
import { CaseView } from "./CaseView";

const without = <T,>(record: Record<string, T>, key: string): Record<string, T> => {
  const { [key]: _, ...rest } = record;
  return rest;
};

export function ExampleCase({ id, today: serverToday }: { id: string; today: Day }) {
  const today = useToday(serverToday);
  const [news, seat] = [useExample(today), useSeatExample(today)];
  const state = useStore();
  const { review, person } = seat.review.cases.some((c) => c.rejection.id === id) ? seat : news;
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
          <p>That’s everything worth reopening for {person.name.split(" ")[0]} this week. The rest can stay closed.</p>
        )
      }
      renderBack={<BackLink href="/">Back to the example</BackLink>}
    />
  );
}
