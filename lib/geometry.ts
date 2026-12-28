import { addDays, daysBetween, type CaseReview, type Day } from "@/engine";

export interface Domain {
  start: Day;
  end: Day;
}

/** Where a day sits on the line, 0 to 100. */
export const at = (day: Day, { start, end }: Domain): number =>
  Math.round(Math.min(1, Math.max(0, daysBetween(start, day) / Math.max(1, daysBetween(start, end)))) * 10_000) / 100;

export interface Span {
  left: number;
  width: number;
}
const span = (from: Day, to: Day, d: Domain): Span => {
  const left = at(from, d);
  return { left, width: Math.max(0, Math.round((at(to, d) - left) * 100) / 100) };
};

export interface LineShape {
  /** From applying to hearing no. */
  waiting: Span;
  /** The part nobody looks at: the job still up after the no. */
  after: Span[];
  /** Between two posts of the same job: it was gone. */
  shut: Span[];
  /** Open, and you have something new. */
  light: Span | null;
  /** From today to the deadline, or a fade when there is none. */
  ahead: (Span & { known: boolean }) | null;
}

export function shapeOf({ rejection: r, window }: CaseReview, today: Day, d: Domain): LineShape {
  return {
    waiting: span(r.appliedOn, r.rejectedOn, d),
    after: r.listing.runs
      .map((run) => ({ from: run.from > r.rejectedOn ? run.from : r.rejectedOn, to: run.to ?? today }))
      .filter((run) => run.to > run.from)
      .map((run) => span(run.from, run.to, d)),
    shut: r.listing.runs.flatMap((run, i) => {
      const next = r.listing.runs[i + 1];
      return run.to && next && next.from > r.rejectedOn ? [span(run.to > r.rejectedOn ? run.to : r.rejectedOn, next.from, d)] : [];
    }),
    light: window && span(window.from, today, d),
    ahead: window && { ...span(today, window.closesOn ?? d.end, d), known: Boolean(window.closesOn) },
  };
}

/** One shared time axis, so every line can be compared with every other. */
export function fieldDomain(cases: CaseReview[], today: Day): Domain {
  const first = cases.reduce((a, c) => (c.rejection.appliedOn < a ? c.rejection.appliedOn : a), today);
  return { start: addDays(first, -1), end: addDays(today, 13) };
}

/** A single case gets an axis of its own, with a little air on both sides. */
export function caseDomain({ rejection: r, window, evidence }: CaseReview, today: Day): Domain {
  const last = [window?.closesOn, r.listing.closesOn, evidence?.on, today].reduce<Day>((a, b) => (b && b > a ? b : a), today);
  const days = daysBetween(r.appliedOn, last);
  return {
    start: addDays(r.appliedOn, -Math.max(1, Math.round(days * 0.04))),
    end: last > today ? addDays(last, Math.max(1, Math.round(days * 0.02))) : addDays(today, Math.max(3, Math.round(days * 0.12))),
  };
}
