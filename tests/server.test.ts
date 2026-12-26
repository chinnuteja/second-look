import { describe, expect, it } from "vitest";
import { assertAllowed, FetchError, isPrivateAddress, readJson } from "../server/fetch.ts";
import { htmlToText } from "../server/html.ts";
import { parseJobLink, readJobPost } from "../server/job-post.ts";
import { allow, sameOrigin } from "../server/limits.ts";
import { seal, unseal } from "../server/seal.ts";

const publicDns = async () => [{ address: "104.18.10.20" }];
const board = new URL("https://api.lever.co/v0/postings/acme/1");
const limits = { bytes: 1000, ms: 200 };

describe("fetching links", () => {
  it.each(["127.0.0.1", "10.1.2.3", "169.254.169.254", "172.20.0.1", "192.168.1.1", "0.0.0.0", "100.64.1.1", "::1", "::", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "not-an-ip"])(
    "treats %s as private", (ip) => expect(isPrivateAddress(ip)).toBe(true));
  it.each(["104.18.10.20", "8.8.8.8", "2606:4700::6810:a14"])("lets %s through", (ip) => expect(isPrivateAddress(ip)).toBe(false));

  it.each(["http://api.lever.co/x", "https://example.com/x", "https://api.lever.co:8443/x", "https://me:pw@api.lever.co/x", "https://api.lever.co.evil.com/x", "file:///etc/passwd"])(
    "blocks %s", async (u) => { await expect(assertAllowed(new URL(u), publicDns)).rejects.toMatchObject({ code: "blocked" }); });
  it("blocks a known host that points inside the network", async () => {
    await expect(assertAllowed(board, async () => [{ address: "104.18.10.20" }, { address: "10.0.0.5" }])).rejects.toMatchObject({ code: "blocked" });
  });

  it("stops reading when a page is too big, even if it lied about its size", async () => {
    const big = async () => new Response(new ReadableStream({ pull: (c) => c.enqueue(new Uint8Array(400)) }));
    await expect(readJson(board, limits, { fetch: big, resolve: publicDns })).rejects.toMatchObject({ code: "too_large" });
  });
  it("gives up when a page is too slow", async () => {
    const slow = ((_: URL, init: RequestInit) => new Promise((_ok, no) => init.signal!.addEventListener("abort", () => no(new Error("late"))))) as unknown as typeof fetch;
    await expect(readJson(board, limits, { fetch: slow, resolve: publicDns })).rejects.toMatchObject({ code: "unreachable" });
  });
  it("never follows a redirect", async () => {
    let mode: string | undefined;
    await readJson(board, limits, { resolve: publicDns, fetch: async (_u, init) => { mode = init?.redirect; return Response.json({}); } });
    expect(mode).toBe("error");
  });
});

const uuid = "ab7e3425-81d5-4705-a7b5-cd60c8a45cdb";
describe("job links", () => {
  it.each([
    ["https://job-boards.greenhouse.io/acme/jobs/5483945008?gh_src=x", "greenhouse"],
    ["https://boards.greenhouse.io/embed/job_app?for=acme&token=123", "greenhouse"],
    [`jobs.lever.co/acme/${uuid}/apply`, "lever"],
    [`https://jobs.eu.lever.co/acme/${uuid}`, "lever-eu"],
    [`https://jobs.ashbyhq.com/acme%20labs/${uuid}`, "ashby"],
  ])("reads %s", (link, name) => expect(parseJobLink(link)?.board).toBe(name));
  it.each(["", "hello", "https://example.com/jobs/1", "https://jobs.lever.co/acme", "http://169.254.169.254/latest/meta-data", `https://jobs.lever.co.evil.com/acme/${uuid}`, `https://jobs.lever.co/a%2F..%2Fx/${uuid}`])(
    "turns away %s", (link) => expect(parseJobLink(link)).toBeNull());
});

describe("reading a job", () => {
  const link = "https://job-boards.greenhouse.io/acme/jobs/12";
  it("reads an open job", async () => {
    const body = { title: "Engineer &amp; Builder", company_name: "Acme", content: "&lt;p&gt;You know SQL&lt;/p&gt;&lt;ul&gt;&lt;li&gt;3+ years&lt;/li&gt;&lt;/ul&gt;", location: { name: "Chicago, IL" }, first_published: "2026-09-01T00:00:00-04:00" };
    const r = await readJobPost(link, async () => ({ status: 200, body }));
    expect(r).toMatchObject({ status: "open", job: { title: "Engineer & Builder", location: "Chicago, IL", postedOn: "2026-09-01", post: "You know SQL\n\n- 3+ years" } });
  });
  it("tells a closed job from a wrong address", async () => {
    expect((await readJobPost(link, async () => ({ status: 404, body: { status: 404, error: "Job not found" } }))).status).toBe("closed");
    expect((await readJobPost(link, async () => ({ status: 404, body: { status: 404, error: "Board not found" } }))).status).toBe("unreachable");
  });
  it("never calls a job closed because the board was down or changed", async () => {
    expect((await readJobPost(link, async () => ({ status: 503, body: null }))).status).toBe("unreachable");
    expect((await readJobPost(link, async () => ({ status: 200, body: { hello: 1 } }))).status).toBe("unreachable");
    expect((await readJobPost(link, async () => { throw new FetchError("unreachable"); })).status).toBe("unreachable");
  });
  it("turns HTML into plain text, scripts removed", () => expect(htmlToText("<p>Hi<script>alert(1)</script></p><b>you</b>")).toBe("Hi\nyou"));
});

describe("limits", () => {
  it("counts per visitor and recovers", () => {
    const now = 1_000;
    for (let i = 0; i < 20; i++) expect(allow("post", "a", 1, now)).toBe(true);
    expect(allow("post", "a", 1, now)).toBe(false);
    expect(allow("post", "b", 1, now)).toBe(true);
    expect(allow("post", "a", 1, now + 11 * 60_000)).toBe(true);
  });
  const from = (headers: Record<string, string>) => sameOrigin({ headers: new Headers(headers) } as never);
  it("only accepts changes from its own pages", () => {
    expect(from({ origin: "https://a.com", host: "a.com" })).toBe(true);
    expect(from({ origin: "https://b.com", host: "a.com" })).toBe(false);
    expect(from({ "sec-fetch-site": "cross-site", host: "a.com" })).toBe(false);
  });
});

describe("sealed cookies", () => {
  const secret = "s".repeat(40);
  const sealed = seal({ accessToken: "abc-token" }, "token", secret);
  it("can be opened again", () => expect(unseal(sealed, "token", secret)).toEqual({ accessToken: "abc-token" }));
  it("does not show the token", () => expect(Buffer.from(sealed, "base64url").toString("latin1")).not.toContain("abc-token"));
  it("falls apart when touched, or used for something else", () => {
    const bytes = Buffer.from(sealed, "base64url");
    bytes[bytes.length - 1]! ^= 1;
    expect(unseal(bytes.toString("base64url"), "token", secret)).toBeNull();
    expect(unseal(sealed, "flow", secret)).toBeNull();
    expect(unseal(sealed, "token", "t".repeat(40))).toBeNull();
    expect(unseal("nonsense", "token", secret)).toBeNull();
  });
});
