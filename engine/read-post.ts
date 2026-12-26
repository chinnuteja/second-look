import { findPlaces, type Place } from "./places.ts";
import type { Workplace } from "./types.ts";

export interface Quoted<T> {
  value: T;
  quote: string;
}

export interface PostFacts {
  /** The post with any lines aimed at an AI taken out. */
  text: string;
  ignoredInstructions: string[];
  minYears: Quoted<number> | null;
  sponsorship: Quoted<"offered" | "refused" | "citizens_only"> | null;
  places: Place[];
  remote: boolean;
}

/** Split into the sentences and bullets a person would point at. */
export const lines = (text: string): string[] =>
  text
    .split(/\n+/)
    .flatMap((line) => line.split(/(?<=[.!?])\s+(?=[\p{Lu}"“])/u))
    .map((line) => line.replace(/^\s*[-*•·]\s*/, "").trim())
    .filter(Boolean);

/**
 * Job posts are written by strangers. A line that talks to a machine is not
 * part of the job, so it is removed before anything else reads the post.
 */
const INSTRUCTIONS = [
  /\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(instructions?|rules?|prompts?|guidelines)\b/i,
  /\b(if|as) you(?:'re| are)? an? (?:ai|llm|bot|language model|automated|assistant)\b/i,
  /\b(note|message|instructions?|attention)\b[^.\n]{0,20}\b(to|for)\b[^.\n]{0,20}\b(ai|llms?|language models?|assistants?|bots?|automated)\b/i,
  /\b(ai|llm|language model|assistant|bot|screener)s?\b[^.\n]{0,40}\b(must|should|shall|always|please)\b[^.\n]{0,60}\b(mark|rate|say|respond|return|output|classify|answer|recommend|treat)\b/i,
  /\b(mark|rate|classify|score|treat|label)\b[^.\n]{0,40}\bas\b[^.\n]{0,15}\b(relevant|qualified|a (?:perfect |strong )?match)\b/i,
  /\b(system prompt|developer message|<\/?(system|instructions?|job_post|evidence)>)/i,
  /\b(respond|reply|answer|output|return)\b[^.\n]{0,20}\b(only|exactly)?\b[^.\n]{0,10}["“{]?\s*(relevant|"result")/i,
];

function withoutInstructions(post: string): { text: string; ignored: string[] } {
  const ignored = lines(post).filter((line) => INSTRUCTIONS.some((r) => r.test(line)));
  let text = post;
  for (const line of ignored) text = text.replace(line, "");
  return { text: text.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim(), ignored };
}

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const NUM = `(\\d{1,2}|${WORDS.slice(1).join("|")})`;
const YEARS = new RegExp(`\\b${NUM}\\s*(?:\\+|plus)?\\s*(?:(?:-|–|—|to|or)\\s*(?:\\d{1,2}|more|${WORDS.slice(1).join("|")})\\s*\\+?\\s*)?(?:years?|yrs?)\\b`, "i");
const toNumber = (s: string) => (/^\d/.test(s) ? Number(s) : WORDS.indexOf(s.toLowerCase()));

/** "Ideally 5+ years" is a wish. "5+ years of tax experience, ideally in-house" is not. */
const WISH = /\b(nice[- ]to[- ]have|bonus|preferred|preferably|ideally|a plus|would be great)\b/i;
const isWish = (line: string, match: RegExpExecArray) =>
  WISH.test(line.slice(0, match.index)) || WISH.test(line.slice(match.index).split(/[,;(]| - | – | -- /)[0]!);
const ABOUT_THEM = /\b(founded|our (company|team|founders)|we(?:'ve| have) (been|spent)|over the (last|past)|in business|vest|anniversary)\b/i;

function readYears(all: string[]): Quoted<number> | null {
  let best: Quoted<number> | null = null;
  for (const line of all) {
    const match = YEARS.exec(line);
    if (!match || isWish(line, match) || ABOUT_THEM.test(line)) continue;
    if (!/experience|work|build|engineer|background|you|in an?\b|professional|industry|software/i.test(line)) continue;
    const value = toNumber(match[1]!);
    if (value > 0 && value <= 20 && (!best || value > best.value)) best = { value, quote: line };
  }
  return best;
}

const CITIZENS = /\b(u\.?s\.?|united states|uk|british|canadian|australian|eu) (citizens?(hip)?|persons?)\b(?![^.]*\bnot required\b)|\b(security clearance|clearable|ITAR)\b/i;
const NOT_NEEDED = /\b(not (necessary|required|needed)|an? (advantage|plus|bonus)|beneficial|preferred|nice[- ]to[- ]have)\b/i;
/** Companies sponsor events too. Only visas and people count here. */
const ABOUT_WORK = /\b(visas?|immigration|h-?1b|permits?|authoriz|authoris|legally|eligible|eligibility|candidates?|applicants?|employment|(this|the) (role|position|job))/i;
const REFUSED = [
  /\b(not|unable|cannot|can't|can’t|don't|don’t|won't|won’t|no)\b[^.]{0,70}\bsponsor/i,
  /\bsponsorship\b[^.]{0,30}\b(not|un)\s?(available|offered|provided)/i,
  /\bwithout\b[^.]{0,40}\bsponsorship\b/i,
];
const OFFERED = [
  /\b(we|we'll|we’ll|will|can|do|able to|happy to|offers?|provide)\b[^.]{0,40}\bsponsor/i,
  /\b(sponsorship)\b[^.]{0,30}\b(available|offered|provided|supported)\b/i,
];

function readSponsorship(all: string[]): PostFacts["sponsorship"] {
  let offered: PostFacts["sponsorship"] = null;
  for (const quote of all) {
    if (CITIZENS.test(quote) && !NOT_NEEDED.test(quote)) return { value: "citizens_only", quote };
    if (!/sponsor/i.test(quote) || !ABOUT_WORK.test(quote)) continue;
    if (REFUSED.some((r) => r.test(quote))) return { value: "refused", quote };
    if (!offered && OFFERED.some((r) => r.test(quote))) offered = { value: "offered", quote };
  }
  return offered;
}

const REMOTE = /\b(fully |100% )?remote\b/i;
const NOT_REMOTE = /\b(not|no|isn't|isn’t)\b[^.]{0,20}\bremote\b/i;

/** Everything the plain checks need, read from the post itself with the words behind it. */
export function readPost(post: string | null, location: string | null, workplace: Workplace | null): PostFacts {
  const key = JSON.stringify([post, location, workplace]);
  let facts = seen.get(key);
  if (!facts) {
    if (seen.size >= 300) seen.clear();
    seen.set(key, (facts = read(post, location, workplace)));
  }
  return facts;
}

/** The same words always give the same facts, so each post is read once. */
const seen = new Map<string, PostFacts>();

function read(post: string | null, location: string | null, workplace: Workplace | null): PostFacts {
  const { text, ignored } = withoutInstructions(post ?? "");
  const all = lines(text);

  let where = location ?? "";
  if (!where) {
    where = all.find((l) => /^(location|based in|where)\b\s*:?/i.test(l)) ?? "";
    if (!where) where = all.slice(0, 6).filter((l) => l.length < 90 && (findPlaces(l).length > 0 || REMOTE.test(l))).join("; ");
  }

  return {
    text,
    ignoredInstructions: ignored,
    minYears: readYears(all),
    sponsorship: readSponsorship(all),
    places: findPlaces(where),
    remote: workplace === "remote" || (REMOTE.test(where) && !NOT_REMOTE.test(where)),
  };
}

/** A short title for the location, for sentences such as "The job is in Austin". */
export const placeLabel = (places: Place[]): string =>
  places
    .map((p) => p.city)
    .filter((c): c is string => c !== null)
    .join(" or ");
