import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { importRejections, openTsenta, READ_ONLY_TOOLS, rowsWith, type Call } from "../server/tsenta-import.ts";
import { begin, finish } from "../server/tsenta-auth.ts";

/** A stand-in for Tsenta, built from its public tool list and sign-in metadata. */
const called: string[] = [];
let forms: URLSearchParams[] = [];
let registered: Record<string, unknown> = {};
let relabel = false;

const tracked = Array.from({ length: 13 }, (_, i) => ({
  id: `t${i}`, applicationId: `a${i}`, companyName: i === 0 ? "Halden" : `Company ${i}`, positionTitle: "Backend Engineer", status: "REJECTED",
  dateApplied: "2026-10-01T09:00:00Z", applicationUrl: i === 0 ? "https://job-boards.greenhouse.io/halden/jobs/1" : null,
  statusHistory: i === 2 ? [] : [{ status: "APPLIED", at: "2026-10-01T09:00:00Z" }, ...(i === 3 ? [{ status: "INTERVIEWING", at: "2026-10-05T09:00:00Z" }] : []), { status: "REJECTED", at: "2026-10-12T09:00:00Z" }],
}));

function tools() {
  const mcp = new McpServer({ name: "tsenta-stand-in", version: "1" });
  const add = (name: string, readOnly: boolean, answer: (a: Record<string, unknown>) => unknown) =>
    mcp.registerTool(name, { description: name, inputSchema: z.looseObject({}), annotations: { readOnlyHint: readOnly, destructiveHint: !readOnly } }, async (args: Record<string, unknown>) => {
      called.push(name);
      return { content: [{ type: "text" as const, text: JSON.stringify(answer(args)) }] };
    });
  const page = <T,>(all: T[], a: Record<string, unknown>) => all.slice((Number(a.page) - 1) * Number(a.limit), Number(a.page) * Number(a.limit));
  add("list-tracked-applications", !relabel, (a) => ({ applications: page(tracked, a), total: tracked.length }));
  add("list-applications", true, (a) => ({ items: page(tracked.map((t, i) => ({ applicationId: t.applicationId, listingId: `job${i}` })), a) }));
  add("get-jobs-by-ids", true, (a) => ({ jobs: (a.jobIds as string[]).map((id) => ({ id, description: "You will build payment systems.", workplaceType: "HYBRID", locations: ["Chicago, IL"] })) }));
  add("list-inbox-messages", true, (a) => ({ messages: page([{ id: "m1", fromName: "Halden Recruiting", subject: "Your application", receivedAt: "2026-10-14T08:00:00Z" }], a) }));
  add("apply-to-job", false, () => ({}));
  add("fetch-job-description", false, () => ({}));
  return mcp;
}

let http: Server, base: string;
beforeAll(async () => {
  http = createServer(async (req, res) => {
    const json = (body: unknown, status = 200) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const body = Buffer.concat(chunks).toString();
    if (req.url?.startsWith("/.well-known/oauth-protected-resource")) return json({ resource: `${base}/api/v1/mcp`, authorization_servers: [base] });
    if (req.url?.startsWith("/.well-known/oauth-authorization-server")) {
      return json({
        issuer: base, authorization_endpoint: `${base}/oauth/authorize`, token_endpoint: `${base}/oauth/token`, registration_endpoint: `${base}/oauth/register`,
        response_types_supported: ["code"], grant_types_supported: ["authorization_code", "refresh_token"], code_challenge_methods_supported: ["S256"], token_endpoint_auth_methods_supported: ["none"],
      });
    }
    if (req.url === "/oauth/register") return (registered = JSON.parse(body)), json({ ...registered, client_id: "client-1" }, 201);
    if (req.url === "/oauth/token") return forms.push(new URLSearchParams(body)), json({ access_token: "good", token_type: "Bearer", expires_in: 86_400, refresh_token: "keep-out" });
    if (req.url === "/api/v1/mcp") {
      if (req.headers.authorization !== "Bearer good") return json({ error: "unauthorized" }, 401);
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
      await tools().connect(transport);
      return transport.handleRequest(req, res, body ? JSON.parse(body) : undefined);
    }
    json({}, 404);
  });
  await new Promise<void>((ok) => http.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
});
afterAll(() => new Promise((ok) => http.close(ok)));
beforeEach(() => {
  called.length = 0;
  forms = [];
  relabel = false;
});

describe("what it may touch", () => {
  it("has a list with nothing on it that writes", () => {
    expect(READ_ONLY_TOOLS).not.toContain("fetch-job-description");
    expect(READ_ONLY_TOOLS).not.toContain("get-application-status");
    for (const tool of READ_ONLY_TOOLS) expect(tool).toMatch(/^(get|list)-/);
  });
  it("refuses anything else before it leaves this server", async () => {
    const { call, close } = await openTsenta("good", `${base}/api/v1/mcp`);
    for (const tool of ["apply-to-job", "fetch-job-description", "send-email"]) await expect(call(tool as never, {})).rejects.toThrow(/Refused/);
    expect(called).toEqual([]);
    await close();
  });
  it("stops using a tool that Tsenta no longer calls read-only", async () => {
    relabel = true;
    const { call, close } = await openTsenta("good", `${base}/api/v1/mcp`);
    await expect(call("list-tracked-applications", {})).rejects.toThrow(/Refused/);
    expect(called).toEqual([]);
    await close();
  });
  it("fails without a valid sign-in", async () => {
    await expect(openTsenta("bad", `${base}/api/v1/mcp`)).rejects.toThrow();
  });
});

describe("importing", () => {
  it("turns applications and emails into rejections", async () => {
    const { call, close } = await openTsenta("good", `${base}/api/v1/mcp`);
    const open = { title: "Backend Engineer", company: "Halden", location: "Chicago, IL", workplace: null, post: "Live post", postedOn: "2026-09-20", closesOn: null };
    const found = await importRejections(call, "2026-12-26", async (url) => ({ status: "open", job: open, url }));
    await close();
    expect(new Set(called)).toEqual(new Set(READ_ONLY_TOOLS));
    expect(found).toHaveLength(12); // Number 2 has no date for the no, so it can't be compared honestly.
    expect(found[0]).toMatchObject({ company: "Halden", post: "Live post", rejectedOn: "2026-10-14", hadInterview: false, listing: { readable: true }, rejectionSource: "Their email on Oct 14, from Tsenta" });
    expect(found[1]).toMatchObject({ rejectedOn: "2026-10-12", post: "You will build payment systems.", location: "Chicago, IL", workplace: "hybrid", listing: { readable: false } });
    expect(found.find((r) => r.id === "tsenta-t3")!.hadInterview).toBe(true);
  });
  it("copes with a result that has another shape", async () => {
    const empty: Call = async () => ({ message: "nothing here" });
    expect(await importRejections(empty, "2026-12-26")).toEqual([]);
    expect(rowsWith({ data: { rows: 1 }, list: [{ companyName: "A" }, null, 3] }, "companyName")).toEqual([{ companyName: "A" }]);
  });
});

describe("signing in", () => {
  it("asks only to read, with PKCE, and never keeps a refresh token", async () => {
    vi.stubEnv("APP_URL", "https://second-look.example");
    const { url, flow } = await begin(`${base}/api/v1/mcp`);
    expect(url.pathname).toBe("/oauth/authorize");
    expect(url.searchParams.get("scope")).toBe("jobs:read inbox:read");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("state")).toBe(flow.state);
    expect(registered).toMatchObject({ redirect_uris: ["https://second-look.example/api/tsenta/callback"], token_endpoint_auth_method: "none" });

    const token = await finish(flow, "the-code", `${base}/api/v1/mcp`);
    expect(forms[0]!.get("code_verifier")).toBe(flow.verifier);
    expect(JSON.stringify(token)).not.toContain("keep-out");
    expect(token.expiresAt).toBeLessThanOrEqual(Date.now() + 3_600_000);
  });
});
