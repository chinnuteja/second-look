import { long, short } from "./dates.ts";
import type { CaseReview, Person } from "./types.ts";

/** Something we know, and where we know it from. */
export interface Fact {
  id: "applied" | "rejected" | "met" | "news" | "asked" | "open" | "you";
  text: string;
  source: string;
}

export interface Sentence {
  start: number;
  end: number;
  text: string;
  /** The facts behind it. Empty for greetings and questions. */
  facts: Fact["id"][];
  /** Set when the sentence says something we have no fact for. */
  concern?: { kind: "no_fact" | "private" | "blame" | "proof" | "guess"; words: string };
}

export const MAX_WORDS = 90;
export const countWords = (text: string): number => text.trim().split(/\s+/).filter(Boolean).length;

export function factsFor({ rejection: r, evidence, seat, judgement, checks }: CaseReview, person: Person): Fact[] {
  const facts: Fact[] = [
    { id: "applied", text: `You applied for ${r.title} at ${r.company} on ${long(r.appliedOn)}.`, source: "Your application" },
    { id: "rejected", text: `They said no on ${long(r.rejectedOn)}${r.hadInterview === false ? ", before an interview" : ""}.`, source: r.rejectionSource },
  ];
  if (seat) facts.push({ id: "met", text: "They met you. You were interviewed and reached the final round.", source: r.rejectionSource });
  if (evidence) facts.push({ id: "news", text: `You ${secondPerson(evidence.detail)}.`, source: `You added this, dated ${short(evidence.on)}` });
  if (judgement?.quote) facts.push({ id: "asked", text: `Their post asks for “${judgement.quote}”.`, source: "The job post" });
  const open = checks.find((c) => c.id === "open");
  if (open?.result === "pass") {
    facts.push({ id: "open", text: seat ? `The job was posted again on ${long(seat.againOn)}.` : open.finding, source: open.source });
  }
  if (person.name) facts.push({ id: "you", text: `Your name is ${person.name}.`, source: "You told us" });
  return facts;
}

export const secondPerson = (detail: string): string =>
  detail.replace(/\bmy\b/g, "your").replace(/\bmyself\b/g, "yourself").replace(/\bI’m\b|\bI'm\b/g, "you’re").replace(/\bI\b/g, "you").replace(/\bme\b/g, "you");

const stem = (w: string) =>
  w.toLowerCase().replace(/[’']s$/, "").replace(/(ations?|ings?|ed|es|s|er|ers|ly)$/, "").replace(/(.)\1$/, "$1").replace(/e$/, "");
const tokens = (s: string) => s.match(/[\p{L}\d][\p{L}\d+#.’'-]*/gu)?.map((t) => t.replace(/[.’'-]+$/, "")) ?? [];

/** Words that carry no claim of their own in a short, polite letter. */
const PLAIN = new Set(
  `a about above applied hearing talking find found add again ago all also am an and any anyone anything application apply appreciate are around as ask at be because been before being best both but by can chance chat close closely consider considering conversation could day did didn direct do does doing down each either else even ever exactly fair feel few first fit fits follow for forward found from full further get give glad go good grateful happen happy have hear heard hello help here hi hiring hope how i if in interest interested into is it its job just keep kind know last later let letter like line listed little look looking love make many match may me mean mention mentioned message might mind month more most much my myself need new next no not note now of off offer old on once one only open opened opening or other our out over part people person place please point position possible post posted posting quick quickly rather read reach reading really reason reconsider regard regards relevant reply right role say saw second see seem send share short should show side since small so some something soon speak spoke start still take talk team tell than thank thanks that the their them then there these they thing think this those though thought time to today together too towards turn turned understand until up update us very want was way we week welcome well were what when where whether which while who why will wish with within without work worth would write writing wrote year yes based bring brought back case question yet you your sincerely dear kindly currently recently ready available able asks asked asking directly specific nothing stand longer invite ok okay already pick left call seat`
    .split(/\s+/)
    .map(stem),
);
/** "can’t", "I’d", "we’ll": grammar, not claims. */
const CONTRACTION = /^(i|we|you|they|he|she|it|that|there|what|let|can|don|won|isn|aren|wasn|weren|didn|doesn|haven|hasn|couldn|wouldn|shouldn)['’](t|d|m|s|re|ve|ll)$/i;
const NUMBER_WORDS = /^(two|three|four|five|six|seven|eight|nine|ten|dozen|hundreds?|thousands?|millions?|billions?|doubled|tripled|half)$/i;
const BLAME = /\b(mistake|mistaken|unfair(ly)?|wrong(ly)?|overlooked|ignored|error|shouldn['’]t have|should have (hired|interviewed)|automated rejection|didn['’]t (even )?(read|look))\b/i;
const PROOF = /\b(proves?|proof|guarantees?|clearly shows|undoubtedly|confirms that i)\b/i;

/** Why a job came back is somebody else's private business, and we do not know it. */
const GUESS = /\b((didn['’]t|did not|never) (join(ed)?|start(ed)?|show(ed)? up|turn(ed)? up)|(first|other) (choice|candidate|person)|backed out|dropped out|turned (you|it|the offer) down|(rejected|declined|refused) (your|the) offer|fell through)\b/i;

const splitSentences = (message: string): Array<[start: number, end: number]> => {
  const out: Array<[number, number]> = [];
  const re = /[^\n.!?]*(?:[.!?](?![\s”"’')]|$)[^\n.!?]*)*[.!?]*[”"’')]*/g;
  for (const m of message.matchAll(re)) {
    const lead = m[0].length - m[0].trimStart().length;
    const text = m[0].trim();
    if (text) out.push([m.index + lead, m.index + lead + text.length]);
  }
  return out;
};

/**
 * Read an edited message and tie each sentence to the facts behind it.
 * Deliberately cautious and local: it runs on every keystroke, sends nothing
 * anywhere, and only ever points something out. The person has the last word.
 */
export function readMessage(message: string, facts: Fact[], keepPrivate: string[] = []): Sentence[] {
  const vocab = facts.map((f) => ({ id: f.id, words: new Set(tokens(f.text).map(stem)) }));
  const known = (w: string) => vocab.some((v) => v.words.has(stem(w)));

  return splitSentences(message).map(([start, end]) => {
    const text = message.slice(start, end);
    const sentence: Sentence = { start, end, text, facts: [] };

    const secret = keepPrivate.find((n) => n.trim().length > 1 && text.toLowerCase().includes(n.trim().toLowerCase()));
    if (secret) return { ...sentence, concern: { kind: "private", words: secret } };
    const blame = BLAME.exec(text);
    if (blame) return { ...sentence, concern: { kind: "blame", words: blame[0] } };
    const guess = GUESS.exec(text);
    if (guess) return { ...sentence, concern: { kind: "guess", words: guess[0] } };
    const proof = PROOF.exec(text);
    if (proof) return { ...sentence, concern: { kind: "proof", words: proof[0] } };

    const words = tokens(text);
    const weighty = words.filter((w) => (!PLAIN.has(stem(w)) && !CONTRACTION.test(w)) || /\d/.test(w) || NUMBER_WORDS.test(w));
    const unknown = weighty.filter((w) => !known(w));

    const salutation = /^(hi|hello|dear|thanks?|thank you|best|kind|warm|sincerely|regards|yours)\b/i.test(text);
    if (unknown.length > 0 && !(salutation && words.length <= 6)) {
      return { ...sentence, concern: { kind: "no_fact", words: unknown.slice(0, 4).join(", ") } };
    }

    if (salutation) return sentence;

    // Best match first. A further fact counts only if it adds a word the others don't cover.
    const mine = [...new Set(weighty.map(stem))];
    const covered = new Set<string>();
    const backed: Fact["id"][] = [];
    const ranked = vocab
      .filter((v) => v.id !== "you")
      .map((v) => ({ id: v.id, hits: mine.filter((w) => v.words.has(w)) }))
      .filter((v) => v.hits.length >= Math.min(2, Math.max(1, mine.length)))
      .sort((x, y) => y.hits.length - x.hits.length);
    for (const { id, hits } of ranked) {
      if (hits.every((w) => covered.has(w))) continue;
      backed.push(id);
      hits.forEach((w) => covered.add(w));
    }
    if (/\b(still|looks?)\b.*\bopen\b/i.test(text) && facts.some((f) => f.id === "open") && !backed.includes("open")) backed.push("open");
    return { ...sentence, facts: backed };
  });
}
