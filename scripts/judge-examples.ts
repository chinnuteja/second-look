/**
 * Asks Claude about the example jobs again and prints the answers next to the
 * saved ones, so a person can compare before changing data/saved-judgements.ts.
 *   ANTHROPIC_API_KEY=... npm run judge:examples
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { exampleEvidence, exampleRejections } from "../data/example.ts";
import { SAVED } from "../data/saved-judgements.ts";
import { JUDGE_SYSTEM, judgePrompt, localToday, readPost, verifyJudgement } from "../engine/index.ts";

const today = localToday();
const client = new Anthropic();
const jobs = new Map(exampleRejections(today).map((r) => [r.id, r]));
const format = betaZodOutputFormat(z.object({ result: z.enum(["relevant", "not_relevant", "unsure"]), quote: z.string(), reason: z.string() }));

const asks = exampleEvidence(today).flatMap((e) => Object.entries(SAVED[e.id] ?? {}).map(([id, saved]) => ({ e, r: jobs.get(id)!, saved })));
let changed = 0;
await Promise.all(
  asks.map(async ({ e, r, saved }) => {
    const { text } = readPost(r.post, r.location, r.workplace);
    const res = await client.beta.messages.parse({
      model: process.env.SECOND_LOOK_MODEL ?? "claude-opus-5-6", max_tokens: 8_000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      system: JUDGE_SYSTEM, messages: [{ role: "user", content: judgePrompt(r.title, text, e) }], output_config: { effort: "medium", format },
    });
    const live = res.parsed_output && res.stop_reason === "end_turn" ? verifyJudgement(res.parsed_output, text, "ai") : null;
    const same = live?.result === saved.result;
    if (!same) changed++;
    console.log(`${same ? "same   " : "CHANGED"} ${e.id} / ${r.id}: ${saved.result} -> ${live?.result ?? "no answer"}${live?.quote ? ` “${live.quote}”` : ""}\n         ${live?.reason ?? ""}`);
  }),
);
console.log(`\n${asks.length} asked, ${changed} different from the saved answers.`);
