import { NextResponse, type NextRequest } from "next/server";
import { readJobPost } from "@/server/job-post";
import { allow, sameOrigin, visitor } from "@/server/limits";
import { PostInput } from "@/server/schemas";

export const maxDuration = 30;

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ status: "blocked" }, { status: 403 });
  const input = PostInput.safeParse(await req.json().catch(() => null));
  if (!input.success) return NextResponse.json({ status: "unsupported" });
  if (!allow("post", visitor(req))) return NextResponse.json({ status: "busy" }, { status: 429 });
  return NextResponse.json(await readJobPost(input.data.url));
}
