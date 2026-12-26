import { NextResponse, type NextRequest } from "next/server";
import { localToday } from "@/engine";
import { allow, sameOrigin, visitor } from "@/server/limits";
import { unseal } from "@/server/seal";
import { sessionSecret, TOKEN_COOKIE, tsentaReady, type Token } from "@/server/tsenta-auth";
import { importRejections, openTsenta } from "@/server/tsenta-import";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  if (!tsentaReady()) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(req)) return new NextResponse(null, { status: 403 });
  const token = unseal<Token>(req.cookies.get(TOKEN_COOKIE)?.value, "token", sessionSecret());
  if (!token || token.expiresAt < Date.now()) return new NextResponse(null, { status: 401 });
  if (!allow("tsenta", visitor(req))) return new NextResponse(null, { status: 429 });
  let session;
  try {
    session = await openTsenta(token.accessToken);
    return NextResponse.json({ rejections: await importRejections(session.call, localToday()) });
  } catch {
    return new NextResponse(null, { status: 502 });
  } finally {
    await session?.close().catch(() => {});
  }
}
