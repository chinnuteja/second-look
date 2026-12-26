import { NextResponse, type NextRequest } from "next/server";
import { siteUrl } from "@/server/env";
import { allow, visitor } from "@/server/limits";
import { seal } from "@/server/seal";
import { begin, FLOW_COOKIE, sessionSecret, tsentaReady } from "@/server/tsenta-auth";

export async function GET(req: NextRequest) {
  if (!tsentaReady()) return new NextResponse(null, { status: 404 });
  const failed = NextResponse.redirect(`${siteUrl()}/try?tsenta=failed`);
  if (!allow("tsenta", visitor(req))) return failed;
  try {
    const { url, flow } = await begin();
    const res = NextResponse.redirect(url);
    res.cookies.set(FLOW_COOKIE, seal(flow, "flow", sessionSecret()), {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/api/tsenta", maxAge: 600,
    });
    return res;
  } catch {
    return failed;
  }
}
