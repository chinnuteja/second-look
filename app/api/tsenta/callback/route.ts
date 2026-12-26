import { NextResponse, type NextRequest } from "next/server";
import { siteUrl } from "@/server/env";
import { seal, unseal } from "@/server/seal";
import { finish, FLOW_COOKIE, sessionSecret, TOKEN_COOKIE, tsentaReady, type Flow } from "@/server/tsenta-auth";

export async function GET(req: NextRequest) {
  if (!tsentaReady()) return new NextResponse(null, { status: 404 });
  const flow = unseal<Flow>(req.cookies.get(FLOW_COOKIE)?.value, "flow", sessionSecret());
  const [code, state] = [req.nextUrl.searchParams.get("code"), req.nextUrl.searchParams.get("state")];
  let outcome = "failed";
  let token = null;
  if (flow && code && state === flow.state) {
    try {
      token = await finish(flow, code);
      outcome = "connected";
    } catch {
      // Said on the page. The details stay out of the logs.
    }
  }
  const res = NextResponse.redirect(`${siteUrl()}/try?tsenta=${outcome}`);
  res.cookies.set(FLOW_COOKIE, "", { path: "/api/tsenta", maxAge: 0 });
  if (token) {
    res.cookies.set(TOKEN_COOKIE, seal(token, "token", sessionSecret()), {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: Math.max(60, Math.floor((token.expiresAt - Date.now()) / 1000)),
    });
  }
  return res;
}
