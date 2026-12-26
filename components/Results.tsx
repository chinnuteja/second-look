import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
import { short, worthReopening, type CaseReview, type Evidence, type Review, type Step } from "@/engine";
import { GROUP, newsTitle, tidy } from "@/lib/copy";
import { caseDomain, shapeOf } from "@/lib/geometry";
import { Line } from "./Line";
import s from "./Results.module.css";

const finding = (c: CaseReview, id: string) => c.checks.find((k) => k.id === id)?.finding ?? "";
const deciding = (c: CaseReview) => c.checks.find((k) => k.result === "fail") ?? c.checks.find((k) => k.result === "unknown");

type Href = (id: string) => string;

function Worth({ c, today, href }: { c: CaseReview; today: string; href: Href }) {
  const { rejection: r, verdict, evidence, judgement } = c;
  const reopened = verdict.kind === "reopened";
  return (
    <article className={s.worth}>
      <h3>
        <Link href={href(r.id)}>{r.title}</Link>
      </h3>
      <p className="quiet">
        {r.company}
        {r.location && `, ${r.location}`}
      </p>
      <ViewTransition name={`line-${r.id}`}>
        <div className={s.strip}>
          <Line shape={shapeOf(c, today, caseDomain(c, today))} size="strip" reopened={reopened} />
        </div>
      </ViewTransition>
      <dl>
        <div>
          <dt>What changed</dt>
          <dd>
            {evidence && tidy(`${newsTitle(evidence)} on ${short(evidence.on)}. `)}
            {judgement?.reason}
          </dd>
        </div>
        <div>
          <dt>Why now</dt>
          <dd>{tidy(finding(c, "open"))}</dd>
        </div>
      </dl>
      <Link href={href(r.id)} className="button" data-quiet={reopened ? "" : undefined}>
        {reopened ? "Reopened. See your message" : "Open this case"}
        <span className="srOnly">
          {r.title}, {r.company}
        </span>
      </Link>
    </article>
  );
}

const Row = ({ c, text, href }: { c: CaseReview; text: string | undefined; href: Href }) => (
  <li>
    <Link href={href(c.rejection.id)}>
      <span className={s.name}>
        {c.rejection.title}, {c.rejection.company}
      </span>
      <span className={s.why}>{text && tidy(text)}</span>
    </Link>
  </li>
);

interface Props {
  review: Review;
  steps: Step[];
  evidence: Evidence[];
  onChangeNews: () => void;
  href?: Href;
  /** One quiet line under the jobs that came back. */
  aside?: ReactNode;
}

export function Results({ review, steps, evidence, onChangeNews, href = (id) => `/case/${id}`, aside }: Props) {
  const worth = worthReopening(review);
  const later = review.cases.filter((c) => c.verdict.kind === "next_week");
  const yours = review.cases.filter((c) => c.verdict.kind === "your_call");
  const left = steps.reduce((n, x) => n + x.cases.length, 0);
  const size = (reason: string) => steps.find((x) => x.reason === reason)?.cases.length ?? 0;

  return (
    <>
      {worth.length > 0 && (
        <section aria-labelledby="worth">
          <h2 id="worth">Worth reopening</h2>
          {worth.map((c) => (
            <Worth key={c.rejection.id} href={href} c={c} today={review.today} />
          ))}
          {aside && <p className={s.aside}>{aside}</p>}
        </section>
      )}

      {worth.length === 0 && yours.length === 0 && (
        <section className={s.none} aria-labelledby="none">
          <h2 id="none">Nothing to reopen, and that’s fine</h2>
          <p>
            {evidence.length > 0
              ? `${newsTitle(evidence[0]!)}, and that is still good news. None of these jobs asked for it, so writing back would cost you hope for little chance.`
              : "Tell us when something new happens and we will look at all of them again."}
          </p>
          {size("location") + size("permission") > 0 && (
            <p>
              What could change the answer: {size("location")} of these are about where you can work, and {size("permission")} are about work permission. If
              either changes, tell us.
            </p>
          )}
        </section>
      )}

      {yours.length > 0 && (
        <section className={s.list} aria-labelledby="yours">
          <h2 id="yours">Yours to judge</h2>
          <p>These pass every plain check. Whether your news fits is a reading question, and no AI has read them. Open one and pick the line it answers.</p>
          <ul>
            {yours.map((c) => (
              <Row key={c.rejection.id} href={href} c={c} text={finding(c, "open")} />
            ))}
          </ul>
        </section>
      )}

      {later.length > 0 && (
        <section className={s.list} aria-labelledby="later">
          <h2 id="later">Good, but next week</h2>
          <p>Two a week, at most. A few careful messages do more than many.</p>
          <ul>
            {later.map((c) => (
              <Row key={c.rejection.id} href={href} c={c} text={finding(c, "relevance")} />
            ))}
          </ul>
        </section>
      )}

      <section className={s.leave} aria-labelledby="leave">
        <h2 id="leave">{left === review.cases.length ? `Leave all ${left}` : `Leave the other ${left}`}</h2>
        {steps.map(({ reason, cases }) => (
          <details key={reason}>
            <summary>
              <span className={s.size}>{cases.length}</span>
              <span>
                <b>{GROUP[reason].title}</b>
                <span className={s.why}>{GROUP[reason].about}</span>
              </span>
            </summary>
            <ul>
              {cases.map((c) => (
                <Row key={c.rejection.id} href={href} c={c} text={reason === "unrelated" ? finding(c, "relevance") : deciding(c)?.finding} />
              ))}
            </ul>
          </details>
        ))}
      </section>

      <section className={s.again} aria-labelledby="again">
        <h2 id="again">Did something else happen?</h2>
        <p>A project shipped, a move, a new work permit. Add it and all {review.cases.length} are checked again.</p>
        <button type="button" className="button" data-quiet="" onClick={onChangeNews}>
          Change what’s new
        </button>
      </section>
    </>
  );
}
