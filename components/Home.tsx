"use client";

import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import { daysBetween, needsJudgement, steps as stepsOf, worthReopening, type Day, type Evidence, type LeaveReason, type Review } from "@/engine";
import { newsTitle, RULED_OUT } from "@/lib/copy";
import { runExample, useExample } from "@/lib/example";
import { askForExample } from "@/lib/judge-client";
import { EMPTY, update, useStore, useToday } from "@/lib/store";
import { Field } from "./Field";
import s from "./Home.module.css";
import { NewsDialog } from "./NewsDialog";
import { Results } from "./Results";
import { useCount, useOpening } from "./use-opening";

const WORDS = ["No", "One", "Two", "Three", "Four", "Five"];

const whatHappened = (evidence: Evidence[]): string => {
  if (evidence.length > 1) return `Then ${WORDS[evidence.length]?.toLowerCase() ?? evidence.length} things changed.`;
  const title = evidence[0] ? newsTitle(evidence[0]) : "Nothing new yet";
  return `Then ${title[0]!.toLowerCase()}${title.slice(1)}.`;
};

function ending(review: Review, total: number): { count: number; line: string; sub: string } {
  const worth = worthReopening(review);
  const yours = review.cases.filter((c) => c.verdict.kind === "your_call").length;
  const later = review.cases.filter((c) => c.verdict.kind === "next_week").length;
  const leave = total - worth.length - yours - later;
  const others = [
    later ? `${later} more can wait until next week.` : "",
    yours ? `${yours} ${yours === 1 ? "needs" : "need"} your eye.` : "",
    `Leave the other ${leave}.${later || yours ? "" : " Each has a reason."}`,
  ]
    .filter(Boolean)
    .join(" ");
  if (worth.length > 0) {
    const all = worth.every((c) => c.verdict.kind === "reopened");
    return { count: worth.length, line: all ? "reopened by you." : worth.length === 1 ? "is worth reopening." : "are worth reopening.", sub: others };
  }
  if (yours > 0) return { count: yours, line: yours === 1 ? "is yours to judge." : "are yours to judge.", sub: `Leave the other ${leave}. Each has a reason.` };
  return { count: 0, line: "worth reopening this time.", sub: "A real answer. You can let these rest." };
}

export function Home({ today: serverToday, hasAi }: { today: Day; hasAi: boolean }) {
  const today = useToday(serverToday);
  const state = useStore();
  const { review, evidence, all } = useExample(today);
  const steps = useMemo(() => stepsOf(review), [review]);
  const { now, skip, replay, recheck } = useOpening(steps.length);
  const dialog = useRef<HTMLDialogElement>(null);
  const [reading, setReading] = useState<"" | "busy" | "failed">("");

  const total = review.cases.length;
  const weeks = Math.round(daysBetween(review.cases[0]!.rejection.appliedOn, review.cases.at(-1)!.rejection.appliedOn) / 7) + 1;
  const end = ending(review, total);
  const done = now.stage === "done";
  const step = now.stage === "checking" ? steps[now.step - 1] : undefined;
  const gone = useMemo(
    () => new Set<LeaveReason>(now.stage === "checking" ? steps.slice(0, now.step).map((x) => x.reason) : []),
    [now, steps],
  );

  const count = useCount(done ? end.count : (step?.remaining ?? total));
  const line = done
    ? end.line
    : step
      ? RULED_OUT[step.reason](step.cases.length)
      : now.stage === "news"
        ? whatHappened(evidence)
        : `rejections in ${weeks} weeks.`;

  const apply = useCallback(
    async (news: string[], own: Evidence[]) => {
      dialog.current?.close();
      window.scrollTo(0, 0);
      setReading("");
      update(() => ({ news, ownNews: own }));
      const waiting = needsJudgement(runExample({ ...EMPTY, ...state, news, ownNews: own }, today).review);
      if (hasAi && waiting.length > 0) {
        setReading("busy");
        const answers = await askForExample(waiting);
        setReading(answers ? "" : "failed");
        if (answers) {
          update((st) => {
            const judgements = { ...st.judgements };
            for (const [evidenceId, byCase] of Object.entries(answers)) judgements[evidenceId] = { ...judgements[evidenceId], ...byCase };
            return { judgements };
          });
        }
      }
      recheck();
    },
    [hasAi, recheck, state, today],
  );

  return (
    <div className={s.home}>
      <section className={s.words} aria-label="What we found">
        <h1>
          <span className={s.count} aria-hidden="true">
            {count}
          </span>
          <span className={s.line} key={reading || line} aria-hidden="true">
            {reading === "busy" ? "Reading the job posts…" : line}
          </span>
          <span className="srOnly">
            {total} rejections. {end.count} {end.line} {end.sub}
          </span>
        </h1>
        {done && <p className={s.sub}>{end.sub}</p>}
        <p className={s.controls}>
          {done ? (
            <>
              <button type="button" className="textButton" onClick={() => dialog.current?.showModal()}>
                Change what’s new
              </button>
              <button type="button" className="textButton" onClick={replay}>
                Replay
              </button>
            </>
          ) : (
            <button type="button" className="textButton" onClick={skip}>
              Skip
            </button>
          )}
        </p>
      </section>

      <section className={s.field} aria-label="All of your rejections">
        <Field
          cases={review.cases}
          today={today}
          evidence={evidence}
          showNews={now.stage !== "all"}
          gone={gone}
          done={done}
          label={`${total} rejections drawn as lines over time. ${end.count} ${end.line}`}
        />
      </section>

      <div className={s.results} data-shown={done || undefined} inert={!done}>
        {reading === "failed" && (
          <p className={s.trouble} role="alert">
            We couldn’t reach the AI that reads job posts, so nothing was guessed. You can judge the open ones yourself, or try again.
          </p>
        )}
        <Results
          review={review}
          steps={steps}
          evidence={evidence}
          onChangeNews={() => dialog.current?.showModal()}
          aside={<Link href="/tsenta">How this could fit inside Tsenta</Link>}
        />
      </div>

      <NewsDialog ref={dialog} all={all} on={state.news} own={state.ownNews} today={today} total={total} hasAi={hasAi} onApply={apply} />
      <noscript>
        <style>{`[class*="results"]{opacity:1!important}`}</style>
      </noscript>
    </div>
  );
}
