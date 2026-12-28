import { countWords, factsFor, MAX_WORDS, readMessage } from "./claims.ts";
import { long } from "./dates.ts";
import type { CaseReview, Person, Seat } from "./types.ts";

export interface Message {
  subject: string;
  body: string;
}

/** Quotes longer than this read like homework. We point at the post instead. */
const MAX_QUOTE_WORDS = 18;

const trimQuote = (q: string) => q.replace(/[.;,:]+$/, "").replace(/"/g, "'");

function whyItMatters({ evidence, judgement }: CaseReview): string {
  if (evidence?.kind === "new_location") return "This role is based here, so I wanted you to know.";
  if (evidence?.kind === "work_permission") {
    return judgement?.quote
      ? "Your post says you can’t sponsor visas, so I wanted you to know."
      : "I wanted you to know, in case that was a question.";
  }
  const quote = judgement?.quote ? trimQuote(judgement.quote) : null;
  return quote && countWords(quote) <= MAX_QUOTE_WORDS
    ? `It brought me back to a line in your post: “${quote}”.`
    : "It brought me back to what your post asks for.";
}

/** They have met. So this one is short, warm, and never asks why the job is back. */
function seatMessage({ rejection: r }: CaseReview, seat: Seat, person: Person): Message {
  const body = [
    `Hi ${r.company} team,`,
    `I interviewed with you for ${r.title} and reached the final round, before you turned me down on ${long(r.rejectedOn)}.`,
    `I saw that the job was posted again on ${long(seat.againOn)}. I am still interested. You have already met me, so we could pick up where we left off.`,
    "Would you be open to a short call?",
    `Thank you,\n${person.name || "[Your name]"}`,
  ].join("\n\n");
  return { subject: `${r.title}: still interested`, body };
}

/** The message, built only from facts. No AI needed. */
export function composeMessage(review: CaseReview, person: Person): Message {
  const { rejection: r, evidence, seat } = review;
  if (seat) return seatMessage(review, seat, person);
  if (!evidence) throw new Error("A message needs new evidence.");
  const news = evidence.detail.replace(/[.\s]+$/, "");
  const before = r.hadInterview === false ? ", before an interview" : "";
  const body = [
    `Hi ${r.company} team,`,
    `I applied for ${r.title} on ${long(r.appliedOn)} and was turned down on ${long(r.rejectedOn)}${before}.`,
    `Since then, I ${news}. ${whyItMatters(review)}`,
    "The role still looks open. Would you take a second look at my application?",
    `Thank you,\n${person.name || "[Your name]"}`,
  ].join("\n\n");
  return { subject: `${r.title}: something new since I applied`, body };
}

/** An AI draft is only used when it passes the same reading an edit gets. */
export function isSafeDraft(body: string, review: CaseReview, person: Person): boolean {
  return (
    countWords(body) <= MAX_WORDS &&
    readMessage(body, factsFor(review, person), review.evidence?.keepPrivate).every((s) => !s.concern)
  );
}
