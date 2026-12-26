/**
 * Relevance answers for the example, written by Claude in advance so the demo
 * works without a key. They go through the same `verifyJudgement` as a live
 * answer: a quote that is not in the post is thrown away.
 * Regenerate them through the API with `npm run judge:examples`.
 */
import { readPost, verifyJudgement, type Judgement, type RawJudgement, type Rejection } from "../engine/index.ts";

const no = (reason: string): RawJudgement => ({ result: "not_relevant", quote: "", reason });
const unsure = (reason: string): RawJudgement => ({ result: "unsure", quote: "", reason });
const yes = (quote: string, reason: string): RawJudgement => ({ result: "relevant", quote, reason });

export const SAVED: Record<string, Record<string, RawJudgement>> = {
  "final-round": {
    halden: yes(
      "You know how to retry a payment safely, so that nobody is ever paid twice",
      "Your final round covered payment retries. This job is about exactly that.",
    ),
    "pell-and-rowan": yes(
      "You have thought hard about ledgers, or other records that must balance every time",
      "Your final round covered ledger design. They ask for it by name.",
    ),
    cartouche: no("They need someone who can draw maps quickly on old phones. Your interviews were about payments."),
    oddfellow: no("This is about cleaning up old data. Your interviews were about payments."),
    linnet: no("They want an iOS app you have already shipped. A backend final round doesn’t show that."),
    greenlock: no("This job is about running servers. Your interviews were about payments."),
    gleaner: no("They ask for search experience. Your interviews didn’t touch it."),
    tidewell: unsure("Retrying payments is close to retrying webhooks, but not the same. We would be guessing."),
  },
  shipped: {
    tidewell: yes(
      "You have built something that recovers and replays failed webhooks",
      "You shipped a tool that does this, and three teams use it.",
    ),
    halden: unsure("Replaying webhooks is close to retrying a payment, but the post is about money. We would be guessing."),
    "pell-and-rowan": no("They ask about ledgers. A webhook tool doesn’t speak to that."),
    cartouche: no("They need fast drawing on phones. Your project is a backend tool."),
    oddfellow: no("They need data clean-up. Your project is about webhooks."),
    linnet: no("They want an iOS app in the store. Your project isn’t one."),
    greenlock: no("They need someone to run servers. Your project doesn’t show that."),
    gleaner: no("They ask for search experience. Your project is about webhooks."),
  },
  internship: {
    halden: no("This job is about payments. Your internship was about speech."),
    "pell-and-rowan": no("This job is about billing records. Your internship was about speech."),
    cartouche: no("This job is about drawing maps. Your internship was about speech."),
    oddfellow: no("This job is about old records. Your internship was about speech."),
    linnet: unsure("They work with sound too, but they ask for a shipped iOS app. We would be guessing."),
    greenlock: no("This job is about running servers. Your internship was about speech."),
    gleaner: no("Their search is over written pages. Your internship was about speech."),
    tidewell: no("This job is about connecting shop systems. Your internship was about speech."),
  },
};

export function savedJudgement(rejection: Rejection, evidenceId: string): Judgement | undefined {
  const raw = SAVED[evidenceId]?.[rejection.id];
  if (!raw) return undefined;
  return verifyJudgement(raw, readPost(rejection.post, rejection.location, rejection.workplace).text, "saved");
}
