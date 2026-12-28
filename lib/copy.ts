import type { Evidence, EvidenceKind, LeaveReason } from "@/engine";

const many = (n: number, one: string, more: string) => (n === 1 ? one : more);

/** Said during the opening while the count falls. */
export const RULED_OUT: Record<LeaveReason, (n: number) => string> = {
  closed: (n) => many(n, "One job has closed.", `${n} jobs have closed.`),
  interviewed: (n) => many(n, "One already interviewed you.", `${n} already interviewed you.`),
  location: (n) => many(n, "One is somewhere you can’t work.", `${n} are somewhere you can’t work.`),
  permission: (n) => many(n, "One can’t sponsor you.", `${n} can’t sponsor you.`),
  level: (n) => many(n, "One wants a different level.", `${n} want a different level.`),
  timing: (n) => many(n, "One came after your news.", `${n} came after your news.`),
  contacted: (n) => many(n, "One already heard from you again.", `${n} already heard from you again.`),
  unchecked: (n) => many(n, "One couldn’t be checked.", `${n} couldn’t be checked.`),
  unrelated: (n) => many(n, "One isn’t about your news.", `${n} aren’t about your news.`),
};

export const GROUP: Record<LeaveReason, { title: string; about: string; next: string }> = {
  closed: {
    title: "The job has closed",
    about: "There is nobody on the other side to read a message.",
    next: "If they post it again, it is worth another look.",
  },
  interviewed: {
    title: "They already interviewed you",
    about: "They met you and decided. Asking again so soon rarely helps.",
    next: "If you reached the final round and the job is posted again weeks later, that changes.",
  },
  location: {
    title: "Somewhere you can’t work",
    about: "The job is tied to a place that doesn’t fit you now.",
    next: "If you move, tell us and we will check again.",
  },
  permission: {
    title: "Work permission",
    about: "You would need sponsorship they don’t offer.",
    next: "If your permission changes, tell us and we will check again.",
  },
  level: {
    title: "The level doesn’t match",
    about: "They are looking for more, or less, experience than you have now.",
    next: "Time takes care of this one. Nothing to fix today.",
  },
  timing: {
    title: "They said no after your news",
    about: "They could already have known, so it isn’t new to them.",
    next: "The next thing you do will be new.",
  },
  contacted: {
    title: "You already wrote back",
    about: "One polite message is enough. The next move is theirs.",
    next: "If they reply, you can take it from there.",
  },
  unchecked: {
    title: "We couldn’t check",
    about: "Something was missing, and we would rather say so than guess.",
    next: "If you know the answer, you can check this one yourself.",
  },
  unrelated: {
    title: "Your news isn’t about this job",
    about: "It is good news. It just doesn’t answer what they asked for.",
    next: "Different news may fit. We will check again when it comes.",
  },
};

/** With no news at all, the timing reason is not about when. There is just nothing to say yet. */
export const groupFor = (reason: LeaveReason, hasNews: boolean): (typeof GROUP)[LeaveReason] =>
  reason === "timing" && !hasNews
    ? { title: "Nothing new to tell them", about: "The job is open, but nothing has changed since they said no.", next: "When something happens, tell us and we will check again." }
    : GROUP[reason];

/** "You reached a final round" */
export const NEWS: Record<EvidenceKind, string> = {
  final_round: "You reached a final round",
  shipped_project: "You shipped a project",
  internship: "You finished an internship",
  new_location: "You moved",
  work_permission: "Your work permission changed",
};
export const newsTitle = (e: Evidence): string =>
  e.kind === "new_location" && e.value ? `You moved to ${e.value}` : NEWS[e.kind];

/** Flags on a timeline have room for two or three words. */
export const NEWS_SHORT: Record<EvidenceKind, string> = {
  final_round: "Final round",
  shipped_project: "Project shipped",
  internship: "Internship done",
  new_location: "You moved",
  work_permission: "New permit",
};

export const CHECK_NAME = {
  open: "Still open",
  interview: "No interview yet",
  location: "Location",
  permission: "Work permission",
  level: "Level",
  timing: "Timing",
  contacted: "First time back",
  relevance: "Fits your news",
} as const;

/** When the job is what changed, two of the checks ask a different question. */
export const CHECK_NAME_SEAT = { ...CHECK_NAME, open: "Open again", interview: "They know you", relevance: "Fits you" } as const;

/** Keeps "Dec 17" on one line. */
export const tidy = (text: string): string =>
  text.replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|January|February|March|April|June|July|August|September|October|November|December) (\d{1,2})\b/g, "$1\u00a0$2");
