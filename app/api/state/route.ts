import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { deleteState, loadState, saveState } from "@/server/db";
import { allow, sameOrigin, visitor } from "@/server/limits";

const MAX_BYTES = 1_000_000;
const Saved = z.looseObject({ version: z.literal(1) });
const refuse = (status: number) => new NextResponse(null, { status });

export async function GET(req: NextRequest) {
  if (!allow("state", visitor(req))) return refuse(429);
  try {
    const saved = await loadState();
    return saved ? NextResponse.json(saved, { headers: { "cache-control": "no-store" } }) : refuse(404);
  } catch {
    return refuse(503);
  }
}

export async function PUT(req: NextRequest) {
  if (!sameOrigin(req)) return refuse(403);
  if (!allow("state", visitor(req))) return refuse(429);
  const text = await req.text();
  if (text.length > MAX_BYTES) return refuse(413);
  try {
    const state = Saved.safeParse(JSON.parse(text));
    if (!state.success) return refuse(400);
    return refuse((await saveState(JSON.parse(text))) ? 204 : 404);
  } catch (error) {
    return refuse(error instanceof SyntaxError ? 400 : 503);
  }
}

/** Removes the row and every cookie, the Tsenta sign-in included. */
export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return refuse(403);
  try {
    await deleteState();
    return refuse(204);
  } catch {
    return refuse(503);
  }
}
