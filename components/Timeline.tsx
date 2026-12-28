import { ViewTransition } from "react";
import { daysBetween, isOpen, long, short, span, type CaseReview, type Day } from "@/engine";
import { NEWS_SHORT } from "@/lib/copy";
import { at, caseDomain, shapeOf } from "@/lib/geometry";
import { Line } from "./Line";
import s from "./Timeline.module.css";

interface Flag {
  day: Day;
  label: string;
  strong?: boolean;
}

function flagsFor({ rejection: r, evidence, seat, window }: CaseReview, today: Day): Flag[] {
  const flags: Flag[] = [
    { day: r.appliedOn, label: "Applied" },
    { day: r.rejectedOn, label: "They said no" },
  ];
  r.listing.runs.forEach((run, i) => {
    if (i > 0 || run.from > r.rejectedOn) flags.push({ day: run.from, label: "Posted again", strong: seat?.againOn === run.from });
    if (run.to && run.to > r.appliedOn) flags.push({ day: run.to, label: "Job closed" });
  });
  if (evidence) flags.push({ day: evidence.on, label: NEWS_SHORT[evidence.kind], strong: true });
  flags.push({ day: today, label: "Today" });
  if (window?.closesOn) flags.push({ day: window.closesOn, label: "Closes" });
  return flags.sort((a, b) => a.day.localeCompare(b.day));
}

/** The case as a picture, and the same thing in one sentence. */
export function Timeline({ review, today, reopened, caption: withCaption = true }: { review: CaseReview; today: Day; reopened: boolean; caption?: boolean }) {
  const domain = caseDomain(review, today);
  const shape = shapeOf(review, today, domain);
  const { window, rejection, seat } = review;

  // Early flags read to the right and step down. Late ones read to the left and
  // step up, so no label ever sits on another flag's pole.
  const flags = flagsFor(review, today).map((f) => ({ ...f, x: at(f.day, domain) }));
  const early = flags.filter((f) => f.x < 50);
  const late = flags.filter((f) => f.x >= 50).reverse();
  const rows = [...early.map((f, row) => ({ ...f, row, side: "right" })), ...late.map((f, i) => ({ ...f, row: early.length + i, side: "left" }))];

  const days = window ? daysBetween(window.from, today) : 0;
  const open = isOpen(rejection.listing, today);
  const closing = window?.closesOn ? `, and closing in ${span(daysBetween(today, window.closesOn))}` : ". No closing date given";
  const caption = window
    ? seat
      ? `The seat has been open again for ${days < 1 ? "less than a day" : span(days)}${closing}.`
      : `The window: open for ${days < 1 ? "less than a day" : span(days)} since your news${closing}.`
    : !rejection.listing.readable
      ? "We couldn’t see if this job is still open."
      : open
        ? "The job is still open, but there is no window here for you right now."
        : "No window. The job closed before you could go back.";

  return (
    <figure className={s.timeline}>
      <ol className={s.flags} style={{ "--rows": rows.length } as React.CSSProperties}>
        {[...rows]
          .sort((a, b) => a.day.localeCompare(b.day))
          .map((f) => (
            <li key={f.label + f.day} data-side={f.side} data-strong={f.strong} style={{ left: `${f.x}%`, "--row": f.row } as React.CSSProperties}>
              <span>
                {f.label} <time dateTime={f.day} aria-label={long(f.day)}>{short(f.day)}</time>
              </span>
            </li>
          ))}
      </ol>
      <ViewTransition name={`line-${rejection.id}`}>
        <div>
          <Line shape={shape} reopened={reopened} />
        </div>
      </ViewTransition>
      <figcaption className={withCaption ? undefined : "srOnly"}>{caption}</figcaption>
    </figure>
  );
}
