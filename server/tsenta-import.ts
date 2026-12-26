import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { isDay, short, type Day, type Rejection, type Workplace } from "@/engine";
import { parseJobLink, readJobPost } from "./job-post.ts";
import { TSENTA_MCP } from "./tsenta-auth.ts";

/**
 * The only Tsenta tools this product can call, taken from
 * https://api.tsenta.com/api/v1/agent/tools, where each is marked read_only.
 *
 * Left out on purpose:
 *  fetch-job-description   has a read scope but is not read-only. On a closed
 *                          page it closes the job for every Tsenta user.
 *  get-application-status  can save a rendered resume when asked for its PDF.
 */
export const READ_ONLY_TOOLS = ["list-tracked-applications", "list-applications", "get-jobs-by-ids", "list-inbox-messages"] as const;
export type ReadOnlyTool = (typeof READ_ONLY_TOOLS)[number];

export type Call = (tool: ReadOnlyTool, args: Record<string, unknown>) => Promise<unknown>;

/** Opens a session that refuses, in code, to call anything off the list. */
export async function openTsenta(accessToken: string, url = TSENTA_MCP): Promise<{ call: Call; close: () => Promise<void> }> {
  const client = new Client({ name: "second-look", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers: { authorization: `Bearer ${accessToken}` } } }));

  // Trust the list above, and also the server: if Tsenta ever stops calling a tool read-only, so do we.
  const { tools } = await client.listTools();
  const safe = new Set(tools.filter((t) => t.annotations?.readOnlyHint !== false && t.annotations?.destructiveHint !== true).map((t) => t.name));

  const call: Call = async (tool, args) => {
    if (!READ_ONLY_TOOLS.includes(tool)) throw new Error(`Refused: ${tool} is not on the read-only list`);
    if (!safe.has(tool)) throw new Error(`Refused: Tsenta does not offer ${tool} as read-only`);
    const result = await client.callTool({ name: tool, arguments: args });
    if (result.isError) throw new Error(`${tool} failed`);
    if (result.structuredContent) return result.structuredContent;
    const text = (result.content as Array<{ type: string; text?: string }>).find((c) => c.type === "text")?.text;
    return text ? JSON.parse(text) : null;
  };
  return { call, close: () => client.close() };
}

type Row = Record<string, unknown>;
const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const day = (v: unknown): Day | null => {
  const d = str(v)?.slice(0, 10) ?? "";
  return isDay(d) ? d : null;
};

/**
 * Tsenta documents its inputs exactly and its results in prose, so the name of
 * the list inside a result is not known. Find it by what the rows contain.
 */
export function rowsWith(result: unknown, field: string): Row[] {
  if (Array.isArray(result)) return result.filter((r): r is Row => isRow(r) && field in r);
  if (!isRow(result)) return [];
  for (const value of Object.values(result)) {
    if (Array.isArray(value) && value.some((r) => isRow(r) && field in r)) return rowsWith(value, field);
  }
  return [];
}

async function pages(call: Call, tool: ReadOnlyTool, args: Row, field: string, limit: number, most: number): Promise<Row[]> {
  const all: Row[] = [];
  for (let page = 1; page <= most; page++) {
    const rows = rowsWith(await call(tool, { ...args, page, limit }), field);
    all.push(...rows);
    if (rows.length < limit) break;
  }
  return all;
}

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\d]/gu, "");
const WORKPLACE: Record<string, Workplace> = { REMOTE: "remote", HYBRID: "hybrid", ONSITE: "onsite" };

/** Applications, their stages and rejection emails, turned into what the engine reads. */
export async function importRejections(call: Call, today: Day, read: typeof readJobPost = readJobPost): Promise<Rejection[]> {
  const [tracked, sent, emails] = await Promise.all([
    pages(call, "list-tracked-applications", { status: "REJECTED" }, "companyName", 10, 20),
    pages(call, "list-applications", { filter: "submitted", includeCounts: false }, "applicationId", 100, 5),
    pages(call, "list-inbox-messages", { category: "REJECTION", sinceDays: 180 }, "receivedAt", 20, 10),
  ]);

  const listingOf = new Map(sent.map((r) => [str(r.applicationId), str(r.listingId)]));
  const listingIds = [...new Set(tracked.map((t) => listingOf.get(str(t.applicationId))).filter((x): x is string => Boolean(x)))];
  const jobs = new Map<string, Row>();
  for (let i = 0; i < listingIds.length; i += 20) {
    // 48,000 characters are shared by the ids in one call: 20 ids at 2,400 each.
    const result = await call("get-jobs-by-ids", { jobIds: listingIds.slice(i, i + 20), descriptionMaxChars: 2400 });
    for (const job of rowsWith(result, "id")) jobs.set(String(job.id), job);
  }

  const one = async (t: Row): Promise<Rejection | null> => {
    const [company, title, appliedOn] = [str(t.companyName), str(t.positionTitle), day(t.dateApplied)];
    if (!company || !title || !appliedOn) return null;

    const history = Array.isArray(t.statusHistory) ? t.statusHistory.filter(isRow) : [];
    const stage = (name: string) => history.find((h) => Object.values(h).includes(name));
    const stageDay = (h: Row | undefined) => Object.values(h ?? {}).map(day).find((d) => d !== null) ?? null;
    const email = emails.find((m) => {
      const from = plain([m.fromName, m.from, m.subject].map((x) => str(x) ?? "").join(" "));
      return plain(company).length > 2 && from.includes(plain(company)) && (day(m.receivedAt) ?? "") >= appliedOn;
    });
    const emailDay = day(email?.receivedAt);
    const rejectedOn = emailDay ?? stageDay(stage("REJECTED"));
    if (!rejectedOn || rejectedOn < appliedOn) return null; // Without a date there is nothing honest to compare with.

    const job = jobs.get(listingOf.get(str(t.applicationId)) ?? "");
    const url = str(t.applicationUrl) ?? str(job?.url);
    const live = url && parseJobLink(url) ? await read(url) : null;
    const locations = Array.isArray(job?.locations) ? job.locations.map((l) => (isRow(l) ? (str(l.name) ?? str(l.city)) : str(l))).filter(Boolean).join("; ") : str(job?.locations);

    return {
      id: `tsenta-${str(t.id) ?? plain(company + title)}`,
      title,
      company,
      location: live?.status === "open" ? live.job.location : locations || null,
      workplace: live?.status === "open" ? live.job.workplace : (WORKPLACE[str(job?.workplaceType) ?? ""] ?? null),
      post: live?.status === "open" ? live.job.post : str(job?.description),
      ...(url && /^https:\/\//.test(url) ? { url } : {}),
      listing:
        live?.status === "open"
          ? { readable: true, runs: [{ from: live.job.postedOn ?? appliedOn }], checkedOn: today, ...(live.job.closesOn ? { closesOn: live.job.closesOn } : {}) }
          : live?.status === "closed"
            ? { readable: true, removed: true, runs: [], checkedOn: today }
            : { readable: false, runs: [], checkedOn: today },
      appliedOn,
      rejectedOn,
      hadInterview: stage("INTERVIEWING") ? true : history.length > 0 ? false : null,
      rejectionSource: emailDay ? `Their email on ${short(emailDay)}, from Tsenta` : "Your Tsenta tracker",
    };
  };

  const out: Rejection[] = [];
  for (let i = 0; i < tracked.length; i += 6) {
    const batch = await Promise.all(tracked.slice(i, i + 6).map(one));
    out.push(...batch.filter((r): r is Rejection => r !== null));
  }
  return out;
}
