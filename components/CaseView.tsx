"use client";

import { useRef, useState, type ReactNode } from "react";
import { composeMessage, factsFor, linesToChoose, long, readPost, secondPerson, type Approval, type CaseReview, type Check, type Day, type LeaveReason, type Person } from "@/engine";
import { CHECK_NAME, CHECK_NAME_SEAT, groupFor, newsTitle, tidy } from "@/lib/copy";
import s from "./CaseView.module.css";
import { MessageEditor } from "./MessageEditor";
import { Timeline } from "./Timeline";

const MARK: Record<Check["result"], { path: string; label: string }> = {
  pass: { path: "M3 9.5l4 4 8-9", label: "Yes" },
  fail: { path: "M3 9h12", label: "No" },
  unknown: { path: "M6 6.5a3 3 0 1 1 4.2 2.7C9.3 9.7 9 10.2 9 11.2M9 14v.6", label: "Not known" },
  skipped: { path: "M8.5 9h1", label: "Not needed" },
};

/** Some posts put a whole paragraph in one line. The full text is one tap away, below. */
const clip = (quote: string) => (quote.length <= 130 ? quote : `${quote.slice(0, 120).replace(/[\s,;:]+\S*$/, "")}…`);

function CheckRow({ check, name }: { check: Check; name: string }) {
  const mark = MARK[check.result];
  return (
    <li className={s.check} data-result={check.result}>
      <svg viewBox="0 0 18 18" width="18" height="18" role="img" aria-label={mark.label}>
        <path d={mark.path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
      </svg>
      <div>
        <h3>{name}</h3>
        <p>{tidy(check.finding)}</p>
        {check.source && (
          <p className={s.source}>
            {tidy(check.source)}
            {check.quote && check.id !== "relevance" && `: “${clip(check.quote)}”`}
          </p>
        )}
      </div>
    </li>
  );
}

/** The post with the matching line marked, so nobody has to take our word for it. */
function JobPost({ review }: { review: CaseReview }) {
  const { rejection: r, judgement } = review;
  if (!r.post) return null;
  const quote = judgement?.quote;
  const at = quote ? r.post.replace(/[‘’]/g, "'").toLowerCase().indexOf(quote.replace(/[‘’]/g, "'").toLowerCase()) : -1;
  return (
    <details className={s.post}>
      <summary>Read the whole job post</summary>
      <div>
        {at >= 0 && quote ? (
          <>
            {r.post.slice(0, at)}
            <mark>{r.post.slice(at, at + quote.length)}</mark>
            {r.post.slice(at + quote.length)}
          </>
        ) : (
          r.post
        )}
        {r.url && (
          <p>
            <a href={r.url} target="_blank" rel="noopener noreferrer">
              See it on the company’s page
            </a>
          </p>
        )}
      </div>
    </details>
  );
}

function headline({ verdict, checks, evidence, seat, rejection: r }: CaseReview): string {
  const first = (id: Check["id"]) => checks.find((c) => c.id === id)!;
  switch (verdict.kind) {
    case "reopened":
      return "Send your message when you’re ready. If they say no again, that is an answer too, and you can let this one rest.";
    case "reopen":
    case "next_week": {
      if (seat) return `You reached the final round, and they said no. ${first("open").finding} So the seat is open, and they have already met you.`;
      const before = r.hadInterview === false ? "They said no before anyone spoke to you." : "They said no.";
      return `${before} Since then, you ${secondPerson(evidence!.detail)}. ${first("open").finding}`;
    }
    case "your_call":
      return "Every plain check passes. One question is left, and it is yours: does your news fit this job?";
    case "leave": {
      const deciding = checks.find((c) => c.result === "fail") ?? checks.find((c) => c.result === "unknown");
      return deciding?.finding ?? groupFor(verdict.reason, true).about;
    }
  }
}

const VERDICT = {
  reopen: "Worth reopening",
  reopened: "Your move now",
  next_week: "Worth reopening next week",
  your_call: "Your call",
  leave: "Leave it",
} as const;

export interface CaseViewProps {
  review: CaseReview;
  person: Person;
  today: Day;
  approval?: Approval;
  draft?: string;
  /** A message written earlier by the AI and already checked. */
  written?: { subject: string; body: string };
  onDraft: (text: string | null) => void;
  onApprove: (message: string) => void;
  onUndo: () => void;
  /** Lets the person choose the matching line when no AI has. */
  onChooseLine?: (quote: string | null) => void;
  /** Lets the person answer something the post left unclear. */
  onConfirm?: (check: Check["id"], yes: boolean) => void;
  renderBack?: ReactNode;
  /** Shown once this one is done. */
  nextUp?: ReactNode;
}

export function CaseView({ review, person, today, approval, draft, written, onDraft, onApprove, onUndo, onChooseLine, onConfirm, renderBack, nextUp }: CaseViewProps) {
  const { rejection: r, verdict, judgement, evidence, seat, checks, ignoredInstructions } = review;
  const reopened = verdict.kind === "reopened";
  const worth = verdict.kind === "reopen" || reopened;
  const top = useRef<HTMLDivElement>(null);
  const reason: LeaveReason | null = verdict.kind === "leave" ? verdict.reason : null;
  // Without any news at all, "not after your news" would make no sense.
  const group = reason && groupFor(reason, checks.find((c) => c.id === "timing")?.finding !== "Nothing new has happened since they said no.");
  const passed = checks.filter((c) => c.result === "pass").length;

  const [copied, setCopied] = useState(false);
  const approve = (message: string, didCopy: boolean) => {
    onApprove(message);
    setCopied(didCopy);
    // Bring the record back into view, so the change is seen and not just done.
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    top.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    top.current?.focus({ preventScroll: true });
  };

  return (
    <div className={s.case} data-verdict={verdict.kind}>
      {renderBack}

      <section className={s.record} ref={top} tabIndex={-1} aria-labelledby="case-title">
        <div className={s.tab} data-reopened={reopened || undefined}>
          <p className={s.closed} aria-hidden={reopened || undefined}>
            <b>Closed</b> since {long(r.rejectedOn)}
          </p>
          <p className={s.reopened} aria-hidden={!reopened || undefined}>
            <b>Reopened</b> {approval ? (approval.on === today ? "today" : `on ${long(approval.on)}`) : ""}
          </p>
        </div>

        <div className={s.head}>
          <div>
            <h1 id="case-title" data-long={r.title.length > 48 || undefined}>
              {r.title}
            </h1>
            <p className={s.where}>
              {r.company}
              {r.location && `, ${r.location}`}
            </p>
          </div>
          <div className={s.verdict}>
            <h2>{seat && verdict.kind === "reopen" ? "The seat is open again" : VERDICT[verdict.kind]}</h2>
            <p role={reopened ? "status" : undefined}>
              {reopened && copied && "Your message is on your clipboard. "}
              {tidy(headline(review))}
            </p>
            {verdict.kind === "reopen" && (
              <a className={s.jump} href="#message">
                Go to the message
              </a>
            )}
          </div>
        </div>

        <Timeline review={review} today={today} reopened={reopened} />
      </section>

      <div className={s.columns}>
        <div className={s.act}>
          {seat && worth && (
            <section className={s.match} aria-labelledby="match-title">
              <h2 id="match-title">Why this one</h2>
              <div className={s.pair}>
                <figure>
                  <figcaption>Then</figcaption>
                  <blockquote>You reached the final round. They said no on {long(r.rejectedOn)}.</blockquote>
                </figure>
                <figure data-new="">
                  <figcaption>Now</figcaption>
                  <blockquote>The same job is posted again, since {long(seat.againOn)}.</blockquote>
                </figure>
              </div>
              <p>Maybe the person they chose never joined. We don’t know, so your message doesn’t guess. It only says you are still interested.</p>
            </section>
          )}

          {judgement?.quote && evidence && worth && (
            <section className={s.match} aria-labelledby="match-title">
              <h2 id="match-title">Why this one</h2>
              <div className={s.pair}>
                <figure>
                  <figcaption>They ask for</figcaption>
                  <blockquote>“{judgement.quote.replace(/[.;,]$/, "")}”</blockquote>
                </figure>
                <figure data-new="">
                  <figcaption>Since they said no</figcaption>
                  <blockquote>
                    {newsTitle(evidence)}, {long(evidence.on)}
                  </blockquote>
                </figure>
              </div>
              <p>{judgement.reason}</p>
              {judgement.by === "you" && <p className="quiet">You chose this line yourself. No AI was asked.</p>}
            </section>
          )}

          {worth && (
            <MessageEditor
              key={r.id}
              facts={factsFor(review, person)}
              keepPrivate={evidence?.keepPrivate ?? []}
              composed={written ?? composeMessage(review, person)}
              draft={approval?.message ?? draft}
              approval={approval}
              today={today}
              onDraft={onDraft}
              onApprove={approve}
              onUndo={onUndo}
            />
          )}

          {reopened && nextUp && <div className={s.nextUp}>{nextUp}</div>}

          {verdict.kind === "next_week" && (
            <section className={s.note}>
              <h2>Good, but not this week</h2>
              <p>
                We suggest two a week at most. A few careful messages do more than many. This one will move up when a place is free, as long as the job is
                still open.
              </p>
            </section>
          )}

          {verdict.kind === "your_call" && evidence && onChooseLine && <ChooseLine review={review} onChoose={onChooseLine} />}

          {group && (
            <section className={s.note}>
              <h2>{group.title}</h2>
              <p>{group.about}</p>
              <p>{group.next}</p>
              {reason === "unchecked" && onConfirm && <Confirm checks={checks} onConfirm={onConfirm} />}
            </section>
          )}
          {group && (
            <JobPost review={review} />
          )}
        </div>

        <section className={s.checks} aria-labelledby="checks-title">
          <h2 id="checks-title">What we checked</h2>
          <p className={s.tally}>{passed === checks.length ? `All ${passed} checks pass.` : `${passed} of ${checks.length} checks pass.`}</p>
          <ul>
            {checks.map((c) => (
              <CheckRow key={c.id} check={c} name={(seat ? CHECK_NAME_SEAT : CHECK_NAME)[c.id]} />
            ))}
          </ul>
          {ignoredInstructions.length > 0 && (
            <div className={s.ignored}>
              <h3>Something we ignored</h3>
              <p>This post has a line written for AI tools, not for you. We took it out before checking, so it changed nothing.</p>
              <p className={s.quote}>“{ignoredInstructions[0]}”</p>
            </div>
          )}
          {!group && <JobPost review={review} />}
        </section>
      </div>
    </div>
  );
}

const QUESTION: Partial<Record<Check["id"], (review: Check) => [question: string, yes: string, no: string]>> = {
  open: () => ["Is the job still open?", "Yes, it’s open", "No, it’s gone"],
  interview: () => ["Did anyone interview you before they said no?", "No, nobody", "Yes"],
  location: () => ["Could you work there?", "Yes, I could", "No"],
  permission: () => ["Can you work there without the company’s help?", "Yes, I can", "No, I’d need sponsorship"],
  level: () => ["Is the level right for you?", "Yes", "No"],
};

function Confirm({ checks, onConfirm }: { checks: Check[]; onConfirm: NonNullable<CaseViewProps["onConfirm"]> }) {
  const open = checks.find((c) => c.result === "unknown" && QUESTION[c.id]);
  if (!open) return null;
  const [question, yes, no] = QUESTION[open.id]!(open);
  return (
    <fieldset className={s.confirm} key={open.id}>
      <legend>{question}</legend>
      <button type="button" className="button" onClick={() => onConfirm(open.id, true)}>
        {yes}
      </button>
      <button type="button" className="button" data-quiet onClick={() => onConfirm(open.id, false)}>
        {no}
      </button>
    </fieldset>
  );
}

function ChooseLine({ review, onChoose }: { review: CaseReview; onChoose: (quote: string | null) => void }) {
  const { rejection: r, evidence } = review;
  const [all] = useState(() => linesToChoose(readPost(r.post, r.location, r.workplace).text, evidence!));
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <section className={s.choose} aria-labelledby="choose-title">
      <h2 id="choose-title">Which line does your news answer?</h2>
      <p>
        You {secondPerson(evidence!.detail)}. Nothing has read this post for you, and we won’t pretend it has. If one of these lines asks for exactly
        that, pick it. If you have to stretch, leave it.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (picked) onChoose(picked);
        }}
      >
        {all.map((line) => (
          <label key={line}>
            <input type="radio" name="line" checked={picked === line} onChange={() => setPicked(line)} />
            <span>{line}</span>
          </label>
        ))}
        {all.length === 0 && <p>We couldn’t find a line that asks for something you could answer.</p>}
        <div className={s.buttons}>
          <button type="submit" className="button" disabled={!picked}>
            This is the line
          </button>
          <button type="button" className="button" data-quiet onClick={() => onChoose(null)}>
            None of them. Leave it
          </button>
        </div>
      </form>
    </section>
  );
}
