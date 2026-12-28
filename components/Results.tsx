import Link from "next/link";
import { short, worthReopening, type CaseReview, type Evidence, type LeaveReason, type Review, type Step } from "@/engine";
import { groupFor, newsTitle, tidy } from "@/lib/copy";
import s from "./Results.module.css";
import { Timeline } from "./Timeline";

const finding = (c: CaseReview, id: string) => c.checks.find((k) => k.id === id)?.finding ?? "";
const deciding = (c: CaseReview) => c.checks.find((k) => k.result === "fail") ?? c.checks.find((k) => k.result === "unknown");

type Href = (id: string) => string;
const toCase: Href = (id) => `/case/${id}`;

/** One job that came back: what it is, the picture of it, and the two reasons. */
export function Card({ c, today, href = toCase }: { c: CaseReview; today: string; href?: Href }) {
  const { rejection: r, verdict, evidence, seat, judgement } = c;
  const reopened = verdict.kind === "reopened";
  const why: Array<[string, string]> = seat
    ? [
        ["What changed", finding(c, "timing")],
        ["Why you", finding(c, "interview")],
      ]
    : [
        ["What changed", `${evidence ? `${newsTitle(evidence)} on ${short(evidence.on)}. ` : ""}${judgement?.reason ?? ""}`],
        ["Why now", finding(c, "open")],
      ];
  return (
    <article className={s.card} data-card="">
      <h3>
        <Link href={href(r.id)}>{r.title}</Link>
      </h3>
      <p className="quiet">
        {r.company}
        {r.location && `, ${r.location}`}
      </p>
      <Timeline review={c} today={today} reopened={reopened} caption={false} />
      <dl>
        {why.map(([term, text]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{tidy(text)}</dd>
          </div>
        ))}
      </dl>
      <Link href={href(r.id)} className="button" data-quiet={reopened ? "" : undefined}>
        {reopened ? "Reopened. See your message" : "Read the message"}
        <span className="srOnly">
          for {r.title}, {r.company}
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

interface Shared {
  review: Review;
  steps: Step[];
  evidence: Evidence[];
  href?: Href;
}

/** What came back, or an honest nothing. */
export function CameBack({ review, steps, evidence, href = toCase }: Shared) {
  const worth = worthReopening(review);
  const later = review.cases.filter((c) => c.verdict.kind === "next_week");
  const yours = review.cases.filter((c) => c.verdict.kind === "your_call");
  const size = (reason: LeaveReason) => steps.find((x) => x.reason === reason)?.cases.length ?? 0;

  return (
    <>
      {worth.length > 0 && (
        <section className={s.worth} aria-labelledby="worth">
          <h2 id="worth">{evidence.length > 0 ? "Something new about you" : "Worth a second look"}</h2>
          {evidence.length > 0 && <p className={s.lead}>They said no before this happened, and the job is open today. So now there is something to tell them.</p>}
          <div className={s.cards} data-count={worth.length}>
            {worth.map((c) => (
              <Card key={c.rejection.id} href={href} c={c} today={review.today} />
            ))}
          </div>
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
    </>
  );
}

/** Every other no, under the one reason that decided it. */
export function Rest({ review, steps, evidence, href = toCase, onChangeNews }: Shared & { onChangeNews: () => void }) {
  const left = steps.reduce((n, x) => n + x.cases.length, 0);
  return (
    <section className={s.leave} aria-labelledby="leave">
      <h2 id="leave">{left === review.cases.length ? `Leave all ${left}` : `Leave the other ${left}`}</h2>
      <p className={s.lead}>Most of the time a no should stay a no. Each one has its reason, and you can look inside.</p>
      <div className={s.reasons}>
        {steps.map(({ reason, cases }) => (
          <details key={reason}>
            <summary>
              <span className={s.size}>{cases.length}</span>
              <span>
                <b>{groupFor(reason, evidence.length > 0).title}</b>
                <span className={s.why}>{groupFor(reason, evidence.length > 0).about}</span>
              </span>
            </summary>
            <ul>
              {cases.map((c) => (
                <Row key={c.rejection.id} href={href} c={c} text={reason === "unrelated" ? finding(c, "relevance") : deciding(c)?.finding} />
              ))}
            </ul>
          </details>
        ))}
      </div>
      <div className={s.again}>
        <p>
          <b>Did something else happen?</b> A project shipped, a move, a new work permit. Add it and all {review.cases.length} are checked again.
        </p>
        <button type="button" className="button" data-quiet="" onClick={onChangeNews}>
          Change what’s new
        </button>
      </div>
    </section>
  );
}

export const Results = (props: Shared & { onChangeNews: () => void }) => (
  <>
    <CameBack {...props} />
    <Rest {...props} />
  </>
);
