"use client";

import Link from "next/link";
import { memo, useCallback, useMemo, useRef, useState } from "react";
import { daysBetween, needsJudgement, steps as stepsOf, worthReopening, type Day, type Evidence, type LeaveReason, type Review } from "@/engine";
import { newsTitle, RULED_OUT } from "@/lib/copy";
import { runExample, useExample } from "@/lib/example";
import { askForExample } from "@/lib/judge-client";
import { EMPTY, update, useStore, useToday } from "@/lib/store";
import s from "./Home.module.css";
import { NewsDialog } from "./NewsDialog";
import { CameBack, Rest } from "./Results";
import { SeatStory } from "./SeatStory";
import { useCount, useOpening } from "./use-opening";
import { Wall } from "./Wall";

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
    return { count: worth.length, line: all ? "reopened by you." : worth.length === 1 ? "is worth a second look." : "are worth a second look.", sub: others };
  }
  if (yours > 0) return { count: yours, line: yours === 1 ? "is yours to judge." : "are yours to judge.", sub: `Leave the other ${leave}. Each has a reason.` };
  return { count: 0, line: "are worth a second look this time.", sub: "A real answer. You can let these rest." };
}

/** On its own, so a ticking number redraws a number and not the page. */
const Count = ({ to }: { to: number }) => useCount(to);
// Everything below the opening stays as it is while the opening plays.
const Below = { CameBack: memo(CameBack), SeatStory: memo(SeatStory), Rest: memo(Rest) };

export function Home({ today: serverToday, hasAi }: { today: Day; hasAi: boolean }) {
  const today = useToday(serverToday);
  const state = useStore();
  const { review, evidence, all } = useExample(today);
  const steps = useMemo(() => stepsOf(review), [review]);
  const { now, skip, replay, recheck } = useOpening(steps.length);
  const dialog = useRef<HTMLDialogElement>(null);
  const [reading, setReading] = useState<"" | "busy" | "failed">("");

  const openNews = useCallback(() => dialog.current?.showModal(), []);

  const total = review.cases.length;
  const weeks = Math.round(daysBetween(review.cases[0]!.rejection.appliedOn, review.cases.at(-1)!.rejection.appliedOn) / 7) + 1;
  const end = ending(review, total);
  const done = now.stage === "done";
  const step = now.stage === "checking" ? steps[now.step - 1] : undefined;
  const gone = useMemo(
    () => new Set<LeaveReason>(now.stage === "checking" ? steps.slice(0, now.step).map((x) => x.reason) : []),
    [now, steps],
  );

  const [line, sub] = done
    ? [end.line, end.sub]
    : step
      ? [RULED_OUT[step.reason](step.cases.length), "Not those."]
      : now.stage === "news"
        ? [whatHappened(evidence), `So we went back to all ${total}.`]
        : ["companies said no.", `That was ${weeks} weeks of applying.`];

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
    <>
      <section className={`night ${s.hero}`} aria-label="What we found">
        <div className="wrap">
          <header className={s.top}>
            <h1>A rejection isn’t always final.</h1>
            <p>When something changes, Second Look finds the few jobs worth asking again.</p>
          </header>

          <div className={s.now} data-lit={(done && end.count > 0) || undefined}>
            <span className={s.count} aria-hidden="true">
              <Count to={done ? end.count : (step?.remaining ?? total)} />
            </span>
            <div aria-hidden="true" key={reading || line}>
              <p className={s.line}>{reading === "busy" ? "Reading the job posts…" : line}</p>
              <p className={s.sub}>{reading === "busy" ? "Only the ones that passed every plain check." : sub}</p>
            </div>
            <p className="srOnly">
              {total} rejections. {end.count} {end.line} {end.sub}
            </p>
          </div>

          <div className={s.wall}>
            <Wall cases={review.cases} gone={gone} done={done} label={`${total} rejections, each drawn as the word no. ${end.count} ${end.line}`} />
          </div>

          <div className={s.controls}>
            {done ? (
              <>
                {end.count > 0 && (
                  <a className="button" href="#came">
                    {end.count === 1 ? "See it" : end.count === 2 ? "See both" : `See all ${end.count}`}
                  </a>
                )}
                <button type="button" className="textButton" onClick={openNews}>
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
          </div>
        </div>
      </section>

      <div id="came" className={`wrap ${s.came}`}>
        {reading === "failed" && (
          <p className={s.trouble} role="alert">
            We couldn’t reach the AI that reads job posts, so nothing was guessed. You can judge the open ones yourself, or try again.
          </p>
        )}
        <Below.CameBack review={review} steps={steps} evidence={evidence} />
      </div>

      <Below.SeatStory today={today} />

      <div className="wrap">
        <Below.Rest review={review} steps={steps} evidence={evidence} onChangeNews={openNews} />
      </div>

      <section className={`night ${s.close}`} aria-labelledby="close">
        <div className="wrap">
          <h2 id="close">One person’s no can be another person’s yes.</h2>
          <p>That is where this gets interesting for Tsenta: the same idea, seen from both sides of a job.</p>
          <div className={s.ways}>
            <Link href="/tsenta" className="button">
              See it inside Tsenta
            </Link>
            <Link href="/try" className="button" data-quiet="">
              Try one of yours
            </Link>
          </div>
        </div>
      </section>

      <NewsDialog ref={dialog} all={all} on={state.news} own={state.ownNews} today={today} total={total} hasAi={hasAi} onApply={apply} />
    </>
  );
}
