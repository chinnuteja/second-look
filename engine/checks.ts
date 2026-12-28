import { ago, daysBetween, short, span } from "./dates.ts";
import { countryName, findPlaces } from "./places.ts";
import { placeLabel, type PostFacts } from "./read-post.ts";
import type { Check, Day, Evidence, Listing, Person, Rejection, Seat } from "./types.ts";

/** Someone one year short of the number in the post is still worth a look. */
export const STRETCH_YEARS = 1;

const JOB_POST = "Job post";
const YOU = "You told us";

export const isOpen = (listing: Listing, today: Day): boolean => {
  const last = listing.runs.at(-1);
  return Boolean(last && !last.to && !(listing.closesOn && listing.closesOn < today));
};

/** Back up within two weeks means they are still looking. Longer than that, somebody had been chosen. */
export const SEAT_DAYS = 14;

/** Did they reach the last round for a job that has now come back? */
export function seatOpenAgain({ finalRound, listing, confirmed, rejectedOn }: Rejection, today: Day): Seat | null {
  const last = listing.runs.at(-1);
  if (!finalRound || !last || !isOpen(listing, today) || confirmed?.open === false) return null;
  if (daysBetween(rejectedOn, last.from) < SEAT_DAYS) return null;
  const closedOn = listing.runs.at(-2)?.to;
  return { againOn: last.from, ...(closedOn ? { closedOn } : {}) };
}

export function checkOpen({ listing, confirmed, rejectedOn }: Rejection, today: Day): Check {
  const source = `Job page, read ${ago(listing.checkedOn, today)}`;
  const base = { id: "open" as const, source };
  if (confirmed?.open !== undefined) {
    return {
      id: "open",
      result: confirmed.open ? "pass" : "fail",
      finding: confirmed.open ? "The job is still open." : "The job has closed.",
      source: YOU,
    };
  }
  if (listing.removed) return { ...base, result: "fail", finding: "The job is no longer on the company’s board." };
  const last = listing.runs.at(-1);
  if (!listing.readable || !last) {
    return { ...base, result: "unknown", finding: "We couldn’t load the job page, so we don’t know if it is still open." };
  }
  if (!isOpen(listing, today)) {
    const on = last.to ?? listing.closesOn!;
    return { ...base, result: "fail", finding: `The job closed on ${short(on)}, ${ago(on, today)}.` };
  }
  const closing = listing.closesOn
    ? ` It closes in ${span(daysBetween(today, listing.closesOn))}, on ${short(listing.closesOn)}.`
    : "";
  if (listing.runs.length > 1) {
    return { ...base, result: "pass", finding: `The job closed, then was posted again on ${short(last.from)}.${closing}` };
  }
  if (last.from > rejectedOn) {
    return { ...base, result: "pass", finding: `The job was posted again on ${short(last.from)}, after they said no.${closing}` };
  }
  return { ...base, result: "pass", finding: `The job is still open.${closing}` };
}

export function checkInterview({ hadInterview, rejectionSource }: Rejection, seat: Seat | null = null): Check {
  const base = { id: "interview" as const, source: rejectionSource };
  if (seat) return { ...base, result: "pass", finding: "You reached the final round, so they already know you." };
  if (hadInterview === null) {
    return { ...base, result: "unknown", finding: "We don’t know if you had an interview first." };
  }
  return hadInterview
    ? { ...base, result: "fail", finding: "They interviewed you before saying no. They have already taken a real look." }
    : { ...base, result: "pass", finding: "You were turned down before anyone spoke to you." };
}

export function checkLocation({ confirmed, location, post }: Rejection, facts: PostFacts, person: Person): Check {
  const id = "location" as const;
  if (confirmed?.location !== undefined) {
    return confirmed.location
      ? { id, result: "pass", finding: "You can work from there.", source: YOU }
      : { id, result: "fail", finding: "You can’t work from there.", source: YOU };
  }

  const home = findPlaces(person.places.join("; "));
  const homeNames = placeLabel(home) || person.places.join(" or ");
  const label = placeLabel(facts.places);
  const base = { id, source: JOB_POST, ...(location ? { quote: location } : {}) };

  const shared = facts.places.find((p) => p.city && home.some((h) => h.city === p.city));
  if (shared) return { ...base, result: "pass", finding: `The job is in ${shared.city}, where you can work.` };

  if (facts.remote && person.openToRemote) {
    const countries = [...new Set(facts.places.map((p) => p.country))];
    const here = home.map((h) => h.country);
    if (countries.length === 0 || countries.some((c) => here.includes(c))) {
      return { ...base, result: "pass", finding: "The job is remote, and you are open to that." };
    }
    if (here.length > 0) {
      return { ...base, result: "fail", finding: `It is remote, but only in ${countries.map(countryName).join(" or ")}.` };
    }
  }

  const wholeCountry = facts.places.find((p) => !p.city && home.some((h) => h.country === p.country));
  if (wholeCountry) {
    return { ...base, result: "pass", finding: `The job is open to people in ${countryName(wholeCountry.country)}.` };
  }

  const known = facts.places.length > 0;
  if (known && home.length > 0) {
    const where = label || facts.places.map((p) => countryName(p.country)).join(" or ");
    return { ...base, result: "fail", finding: `The job is in ${where}. You can work from ${homeNames}${person.openToRemote ? " or remotely" : ""}.` };
  }
  const typed = person.places.find((p) => p.trim() && location?.toLowerCase().includes(p.trim().toLowerCase()));
  if (typed) return { ...base, result: "pass", finding: `The job is in ${typed}, where you can work.` };
  return {
    ...base,
    result: "unknown",
    finding: location
      ? `The post says “${location}”. We can’t tell if that works for you.`
      : post
        ? "The post doesn’t say where the job is."
        : "We don’t have the job post, so we can’t check the location.",
  };
}

export function checkPermission({ post, confirmed }: Rejection, facts: PostFacts, person: Person): Check {
  const id = "permission" as const;
  if (confirmed?.permission !== undefined) {
    return confirmed.permission
      ? { id, result: "pass", finding: "You can work there without anything from the company.", source: YOU }
      : { id, result: "fail", finding: "You would need sponsorship they don’t offer.", source: YOU };
  }
  const { sponsorship } = facts;
  const base = { id, source: JOB_POST, ...(sponsorship ? { quote: sponsorship.quote } : {}) };
  let countries = [...new Set(facts.places.map((p) => p.country))];
  // No country named, but the place works for them: judge it where they live.
  if (countries.length === 0 && (confirmed?.location || facts.remote)) {
    countries = [...new Set(findPlaces(person.places.join("; ")).map((p) => p.country))];
  }
  const allowed = countries.find((c) => person.workCountries.includes(c));

  if (allowed) {
    if (sponsorship?.value === "citizens_only") {
      return { ...base, result: "unknown", finding: "The post asks for citizenship or a clearance. We don’t know if you have it." };
    }
    return { ...base, result: "pass", finding: `You can work in ${countryName(allowed)} without sponsorship.` };
  }
  if (sponsorship?.value === "offered") return { ...base, result: "pass", finding: "You need sponsorship, and they offer it." };
  if (sponsorship?.value === "refused") return { ...base, result: "fail", finding: "You need sponsorship, and they don’t offer it." };
  if (sponsorship?.value === "citizens_only") return { ...base, result: "fail", finding: "The job is only open to citizens." };
  if (countries.length === 0) {
    return {
      ...base,
      result: "unknown",
      finding: post
        ? "The post doesn’t name a country, so we can’t tell if you need sponsorship."
        : "We don’t have the job post, so we can’t check work permission.",
    };
  }
  return {
    ...base,
    result: "unknown",
    finding: `You would need sponsorship in ${countries.map(countryName).join(" or ")}, and the post doesn’t say if they offer it.`,
  };
}

const INTERN = /\b(intern|internship|co-?op|working student|apprentice)\b/i;
const TITLE_YEARS: ReadonlyArray<readonly [RegExp, number, string]> = [
  [/\b(staff|principal|distinguished|director|head|vp|chief)\b/i, 8, "a staff or leadership role"],
  [/\b(lead|manager)\b/i, 6, "a lead role"],
  [/\b(senior|sr\.?|snr)\b/i, 5, "a senior role"],
];
const years = (n: number) => `${n} ${n === 1 ? "year" : "years"}`;

export function checkLevel({ title, post, confirmed }: Rejection, facts: PostFacts, person: Person): Check {
  const id = "level" as const;
  if (confirmed?.level !== undefined) {
    return confirmed.level
      ? { id, result: "pass", finding: "You said the level is right for you.", source: YOU }
      : { id, result: "fail", finding: "You said the level isn’t right for you.", source: YOU };
  }
  const base = { id, source: JOB_POST };
  if (INTERN.test(title) && person.years >= 1) {
    return { ...base, result: "fail", finding: `This is an internship. You already have ${years(person.years)} of experience.`, quote: title };
  }
  if (facts.minYears) {
    const { value, quote } = facts.minYears;
    if (value <= person.years) return { ...base, result: "pass", finding: `They ask for ${years(value)}. You have ${person.years}.`, quote };
    if (value - person.years <= STRETCH_YEARS) {
      return { ...base, result: "pass", finding: `They ask for ${years(value)}. You have ${person.years}, which is close enough to ask.`, quote };
    }
    return { ...base, result: "fail", finding: `They ask for ${years(value)}. You have ${person.years}.`, quote };
  }
  const senior = TITLE_YEARS.find(([word]) => word.test(title));
  if (senior && person.years < senior[1] - STRETCH_YEARS) {
    return { ...base, result: "fail", finding: `This is ${senior[2]}. You have ${years(person.years)} of experience.`, quote: title };
  }
  if (post === null) return { ...base, result: "unknown", finding: "We don’t have the job post, so we can’t check the level." };
  return { ...base, result: "pass", finding: "Nothing in the post rules out your level." };
}

export function checkTiming({ rejectedOn }: Rejection, evidence: Evidence[], seat: Seat | null = null): Check {
  const base = { id: "timing" as const, source: "The dates of both" };
  if (seat) return { ...base, result: "pass", finding: `The job came back ${span(daysBetween(rejectedOn, seat.againOn))} after they said no.` };
  const after = evidence.filter((e) => e.on > rejectedOn).sort((a, b) => (a.on < b.on ? 1 : -1))[0];
  if (after) {
    return { ...base, result: "pass", finding: `Your news came ${span(daysBetween(rejectedOn, after.on))} after they said no.` };
  }
  return {
    ...base,
    result: "fail",
    finding: evidence.length
      ? "They said no after this had already happened, so it isn’t news to them."
      : "Nothing new has happened since they said no.",
  };
}

export function checkContacted({ contactedAgainOn }: Rejection): Check {
  const base = { id: "contacted" as const, source: "Your messages" };
  return contactedAgainOn
    ? { ...base, result: "fail", finding: `You already wrote back to them on ${short(contactedAgainOn)}. Once is enough.` }
    : { ...base, result: "pass", finding: "You haven’t written back to them before." };
}
