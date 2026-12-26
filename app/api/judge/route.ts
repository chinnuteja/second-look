import { NextResponse, type NextRequest } from "next/server";
import { exampleRejections } from "@/data/example";
import { localToday } from "@/engine";
import { judge } from "@/server/claude";
import { hasAi } from "@/server/env";
import { allow, sameOrigin, visitor } from "@/server/limits";
import { JudgeInput } from "@/server/schemas";

export const maxDuration = 60;

/** Reads job posts against new evidence. Nothing it receives is logged or kept. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "blocked" }, { status: 403 });
  if (!hasAi()) return NextResponse.json({ error: "no_ai" }, { status: 503 });
  const parsed = JudgeInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_input" }, { status: 400 });
  const input = parsed.data;
  const cost = input.kind === "example" ? input.ids.length : 1;
  if (!allow("ai", visitor(req), cost)) return NextResponse.json({ error: "busy" }, { status: 429 });

  try {
    if (input.kind === "own") {
      return NextResponse.json({ judgement: await judge(input.title, input.post, input.evidence) });
    }
    const cases = exampleRejections(localToday()).filter((r) => input.ids.includes(r.id) && r.post);
    const answers = await Promise.all(cases.map(async (r) => [r.id, await judge(r.title, r.post!, input.evidence)] as const));
    return NextResponse.json({ judgements: Object.fromEntries(answers) });
  } catch (error) {
    // The kind of failure is useful. The content of the request is nobody's business.
    console.error("judge failed, status:", (error as { status?: number }).status ?? "no answer");
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}
