import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { JUDGE_SYSTEM, judgePrompt, readPost, verifyJudgement, type Evidence, type Judgement } from "@/engine";

const RawJudgementSchema = z.object({
  result: z.enum(["relevant", "not_relevant", "unsure"]),
  quote: z.string().describe("The matching line, copied exactly from the job post. Empty unless relevant."),
  reason: z.string().describe("One short sentence, speaking to the person as you."),
});

let client: Anthropic | undefined;
const claude = () => (client ??= new Anthropic({ timeout: 40_000, maxRetries: 1 }));

/**
 * One question to Claude about one job. The answer is never trusted as it is:
 * `verifyJudgement` throws out any quote that is not really in the post. If the
 * model declines or runs out of room, that is "unsure", which means leave it.
 */
export async function judge(title: string, post: string, evidence: Evidence, by: "ai" | "saved" = "ai"): Promise<Judgement> {
  const { text } = readPost(post, null, null);
  const response = await claude().beta.messages.parse({
    model: process.env.SECOND_LOOK_MODEL ?? "claude-opus-5-6",
    max_tokens: 8_000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: JUDGE_SYSTEM,
    messages: [{ role: "user", content: judgePrompt(title, text, evidence) }],
    output_config: { effort: "medium", format: betaZodOutputFormat(RawJudgementSchema) },
  });
  if (response.stop_reason !== "end_turn" || !response.parsed_output) {
    return { result: "unsure", quote: null, reason: "The AI couldn’t give a clear answer.", by };
  }
  return verifyJudgement(response.parsed_output, text, by);
}
