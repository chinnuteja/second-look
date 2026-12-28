/** A calendar day, "2026-12-26". The engine never deals in times of day. */
export type Day = string;

/** One stretch during which a post was live. No `to` means it is still up. */
export interface Run {
  from: Day;
  to?: Day;
}

export interface Listing {
  /** False when we tried to read the post and could not. */
  readable: boolean;
  runs: Run[];
  /** The company's board answered and the job is no longer on it. */
  removed?: boolean;
  /** The deadline, when the company gives one. */
  closesOn?: Day;
  checkedOn: Day;
}

export type Workplace = "remote" | "hybrid" | "onsite";

export interface Rejection {
  id: string;
  title: string;
  company: string;
  /** As the company wrote it, for example "New York, NY or Remote (US)". */
  location: string | null;
  workplace: Workplace | null;
  /** The full text of the job post, or null when we do not have it. */
  post: string | null;
  url?: string;
  listing: Listing;
  appliedOn: Day;
  rejectedOn: Day;
  /** Null when nobody told us. */
  hadInterview: boolean | null;
  /** True only when they told us they got to the last round. */
  finalRound?: boolean;
  contactedAgainOn?: Day;
  /** Where the rejection date came from, in words. */
  rejectionSource: string;
  /** Answers the person gave when the post was unclear. */
  confirmed?: Partial<Record<"open" | "location" | "permission" | "level", boolean>>;
}

export interface Person {
  name: string;
  years: number;
  /** Cities they can work from. */
  places: string[];
  openToRemote: boolean;
  /** Country codes where they can work without sponsorship. */
  workCountries: string[];
}

export type EvidenceKind =
  | "final_round"
  | "shipped_project"
  | "internship"
  | "new_location"
  | "work_permission";

export interface Evidence {
  id: string;
  kind: EvidenceKind;
  on: Day;
  /** Completes the sentence "Since then, I ...". */
  detail: string;
  /** For new_location: the city. For work_permission: the country code. */
  value?: string;
  /** Names that must never reach the message, such as the other company. */
  keepPrivate?: string[];
}

export type JudgementResult = "relevant" | "not_relevant" | "unsure";

/** Who made the relevance call. Shown to the person every time. */
export type JudgedBy = "ai" | "saved" | "you" | "rule";

export interface Judgement {
  result: JudgementResult;
  /** Exact words from the job post. Null unless relevant. */
  quote: string | null;
  reason: string;
  by: JudgedBy;
}

export type CheckId =
  | "open"
  | "interview"
  | "location"
  | "permission"
  | "level"
  | "timing"
  | "contacted"
  | "relevance";

export interface Check {
  id: CheckId;
  result: "pass" | "fail" | "unknown" | "skipped";
  /** One plain sentence. */
  finding: string;
  /** Where the fact came from, in words. */
  source: string;
  /** The words in the post behind the finding, when there are any. */
  quote?: string;
}

export type LeaveReason =
  | "closed"
  | "interviewed"
  | "location"
  | "permission"
  | "level"
  | "timing"
  | "contacted"
  | "unrelated"
  | "unchecked";

export type Verdict =
  | { kind: "reopen" }
  /** Good, but this week's two places are taken. */
  | { kind: "next_week" }
  /** Passes every plain check. Nobody has judged the evidence yet. */
  | { kind: "your_call" }
  | { kind: "reopened"; on: Day }
  | { kind: "leave"; reason: LeaveReason };

/**
 * The other thing that can change a no. The person got to the last round, the
 * job was filled, and weeks later the same job is posted again. We never know
 * why, and never say we do.
 */
export interface Seat {
  againOn: Day;
  /** When the post came down, if we saw that. */
  closedOn?: Day;
}

/** Days on which the job is open and something is new: about the person, or about the job. */
export interface OpenWindow {
  from: Day;
  to: Day;
  closesOn?: Day;
}

export interface CaseReview {
  rejection: Rejection;
  verdict: Verdict;
  checks: Check[];
  /** The one piece of evidence that decided it. */
  evidence: Evidence | null;
  /** Set when what changed is the job, not the person. */
  seat: Seat | null;
  judgement: Judgement | null;
  window: OpenWindow | null;
  /** Lines in the post that tried to give instructions to an AI. Ignored. */
  ignoredInstructions: string[];
}

export interface Review {
  today: Day;
  cases: CaseReview[];
}

export interface Approval {
  on: Day;
  message: string;
}

export type JudgementLookup = (rejectionId: string, evidence: Evidence) => Judgement | undefined;
