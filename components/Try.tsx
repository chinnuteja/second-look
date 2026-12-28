"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { steps, withAnswer, type Day, type Evidence, type Person } from "@/engine";
import { needsReading, readWithAi, reviewImported, reviewOwn } from "@/lib/own";
import { update, useReady, useStore, useToday, type OwnCase } from "@/lib/store";
import { BackLink } from "./BackLink";
import { CaseView } from "./CaseView";
import { Results } from "./Results";
import s from "./Try.module.css";
import { TryForm } from "./TryForm";

const VERDICT = { reopen: "Worth reopening", reopened: "Reopened", next_week: "Worth reopening next week", your_call: "Your call", leave: "Leave it" } as const;
const MAX_IMPORT_READS = 8;

const change = (id: string, fn: (o: OwnCase) => OwnCase) => update((st) => ({ own: st.own.map((o) => (o.rejection.id === id ? fn(o) : o)) }));

export function Try({ today: serverToday, hasAi, tsenta }: { today: Day; hasAi: boolean; tsenta: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const today = useToday(serverToday);
  const ready = useReady();
  const state = useStore();
  const [reading, setReading] = useState(false);
  const [failed, setFailed] = useState(false);

  const id = params.get("case");
  const showImport = params.get("from") === "tsenta";
  const own = state.own.find((o) => o.rejection.id === id);
  const me = state.me;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id, showImport]);

  const imported = useMemo(() => (me && showImport ? reviewImported(state, me, today) : null), [me, showImport, state, today]);

  const read = async (cases: OwnCase[]) => {
    setFailed(false);
    if (!hasAi || cases.length === 0) return;
    setReading(true);
    const answers = await Promise.all(cases.map(async (o) => [o.rejection.id, await readWithAi(o)] as const));
    for (const [caseId, judgement] of answers) {
      if (judgement === "failed") setFailed(true);
      else change(caseId, (o) => ({ ...o, judgement }));
    }
    setReading(false);
  };

  const start = (person: Person, cases: OwnCase[], from: OwnCase["from"]) => {
    update((st) => ({
      me: person,
      own: from === "tsenta" ? [...st.own.filter((o) => o.from !== "tsenta"), ...cases] : [...cases, ...st.own].slice(0, 200),
    }));
    router.push(from === "tsenta" ? "/try?from=tsenta" : `/try?case=${cases[0]!.rejection.id}`);
    void read(cases.filter((o) => needsReading(o, person, today)).slice(0, MAX_IMPORT_READS));
  };

  // A saved case lives in the browser, so it can only be drawn there.
  if (!ready && (id || showImport)) return <div className={s.wait} aria-hidden="true" />;

  if (own && me) {
    const review = reviewOwn(own, me, state, today);
    if (reading && review.verdict.kind === "your_call") return <Reading title={own.rejection.title} company={own.rejection.company} />;
    return (
      <>
        {failed && review.verdict.kind === "your_call" && (
          <p className={s.trouble} role="alert">
            We couldn’t reach the AI that reads job posts, so we won’t guess. You can judge it yourself below, or{" "}
            <button type="button" className="textButton" onClick={() => void read([own])}>
              try again
            </button>
            .
          </p>
        )}
        <CaseView
          review={review}
          person={me}
          today={today}
          approval={state.approvals[own.rejection.id]}
          draft={state.drafts[own.rejection.id]}
          onDraft={(text) =>
            update((st) => {
              const { [own.rejection.id]: _, ...rest } = st.drafts;
              return { drafts: text === null ? rest : { ...rest, [own.rejection.id]: text } };
            })
          }
          onApprove={(message) => update((st) => ({ approvals: { ...st.approvals, [own.rejection.id]: { on: today, message } } }))}
          onUndo={() =>
            update((st) => {
              const { [own.rejection.id]: _, ...approvals } = st.approvals;
              return { approvals };
            })
          }
          onChooseLine={(quote) =>
            change(own.rejection.id, (o) => ({
              ...o,
              judgement: quote
                ? { result: "relevant", quote, reason: "You said your news answers this line.", by: "you" }
                : { result: "not_relevant", quote: null, reason: "You said none of the lines fit your news.", by: "you" },
            }))
          }
          onConfirm={(check, yes) => {
            const answered = { ...own, rejection: withAnswer(own.rejection, check, yes) };
            change(own.rejection.id, () => answered);
            if (needsReading(answered, me, today)) void read([answered]);
          }}
          renderBack={
            <BackLink href={own.from === "tsenta" ? "/try?from=tsenta" : "/try"}>
              {own.from === "tsenta" ? "All of your Tsenta rejections" : "Check another one"}
            </BackLink>
          }
        />
      </>
    );
  }

  if (imported && imported.cases.length > 0) {
    const news: Evidence[] = state.own.filter((o) => o.from === "tsenta").slice(0, 1).flatMap((o) => o.evidence ?? []);
    const all = steps(imported);
    return (
      <div className={s.imported}>
        <h1>{imported.cases.length} rejections, checked again</h1>
        {reading && <p role="status">Reading the job posts that passed the plain checks…</p>}
        <Results review={imported} steps={all} evidence={news} onChangeNews={() => router.push("/try")} href={(x) => `/try?case=${x}`} />
      </div>
    );
  }

  const earlier = state.own.filter((o) => o.from === "try");
  return (
    <div className={s.try}>
      <div className={s.intro}>
        <h1>Take a second look at one of yours</h1>
        <p>One job that said no, and one thing that changed since: you, or the job. You get a straight answer, and it may well be “Leave it”.</p>
        <p className="quiet">
          {hasAi
            ? "The job post and your news are sent to an AI once, to judge if they fit. We keep no log of them."
            : "No AI is connected here yet. Every plain check still runs for real. Then you see the lines in the post and judge the fit yourself."}
        </p>
        {me && earlier.length > 0 && (
          <section className={s.earlier} aria-labelledby="earlier">
            <h2 id="earlier">Checked before</h2>
            <ul>
              {earlier.map((o) => (
                <li key={o.rejection.id}>
                  <button type="button" onClick={() => router.push(`/try?case=${o.rejection.id}`)}>
                    <span>
                      {o.rejection.title}, {o.rejection.company}
                    </span>
                    <small>{VERDICT[reviewOwn(o, me, state, today).verdict.kind]}</small>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {ready ? <TryForm today={today} me={me} tsenta={tsenta} onStart={start} /> : <div className={s.wait} aria-hidden="true" />}
    </div>
  );
}

function Reading({ title, company }: { title: string; company: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 9000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className={s.reading} role="status">
      <h1>{title}</h1>
      <p className="quiet">{company}</p>
      <div className={s.progress} aria-hidden="true" />
      <p>{slow ? "Still reading. Some posts are long." : "Every plain check passed. Reading the post to see if your news fits."}</p>
    </div>
  );
}
