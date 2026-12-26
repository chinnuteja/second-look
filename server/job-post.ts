import { z } from "zod";
import { findPlaces, type Day, type Workplace } from "@/engine";
import { FetchError, readJson, type Limits } from "./fetch.ts";
import { decodeEntities, htmlToText } from "./html.ts";

/**
 * Public job board APIs, checked against their docs in December 2026:
 *  Greenhouse  https://docs.greenhouse.io/job-board.html
 *  Lever       https://github.com/lever/postings-api
 *  Ashby       https://developers.ashbyhq.com/docs/public-job-posting-api
 *              (no single-job endpoint, so the whole board is read)
 */
export interface JobRef {
  board: "greenhouse" | "lever" | "lever-eu" | "ashby";
  company: string;
  id: string;
}

export interface JobPost {
  title: string;
  company: string;
  location: string | null;
  workplace: Workplace | null;
  post: string;
  postedOn: Day | null;
  closesOn: Day | null;
}

export type JobResult =
  | { status: "open"; job: JobPost; url: string }
  | { status: "closed"; company: string; url: string }
  | { status: "unsupported" }
  | { status: "unreachable" };

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const SLUG = "[A-Za-z0-9][A-Za-z0-9._%+-]{0,80}";

/** Work out which board and job a link points at. The link itself is never fetched. */
export function parseJobLink(input: string): JobRef | null {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`);
  } catch {
    return null;
  }
  const { hostname: host, pathname: path } = url;
  if (/%(2f|5c|00)/i.test(path)) return null; // No slashes hidden inside a name.
  const match = (pattern: string) => new RegExp(`^/${pattern}`, "i").exec(path);

  if (/^(boards|job-boards)(\.eu)?\.greenhouse\.io$/.test(host)) {
    const m = match(`(${SLUG})/jobs/(\\d{1,20})`);
    if (m) return { board: "greenhouse", company: m[1]!, id: m[2]! };
    const [board, id] = [url.searchParams.get("for"), url.searchParams.get("token")];
    if (path.startsWith("/embed/") && board && id && new RegExp(`^${SLUG}$`).test(board) && /^\d{1,20}$/.test(id)) {
      return { board: "greenhouse", company: board, id };
    }
  }
  if (host === "jobs.lever.co" || host === "jobs.eu.lever.co") {
    const m = match(`(${SLUG})/(${UUID})`);
    if (m) return { board: host === "jobs.lever.co" ? "lever" : "lever-eu", company: m[1]!, id: m[2]!.toLowerCase() };
  }
  if (host === "jobs.ashbyhq.com") {
    const m = match(`(${SLUG})/(${UUID})`);
    if (m) return { board: "ashby", company: m[1]!, id: m[2]!.toLowerCase() };
  }
  return null;
}

const ENDPOINT: Record<JobRef["board"], { url: (r: JobRef) => string; limits: Limits }> = {
  greenhouse: { url: (r) => `https://boards-api.greenhouse.io/v1/boards/${r.company}/jobs/${r.id}`, limits: { bytes: 2_000_000, ms: 8_000 } },
  lever: { url: (r) => `https://api.lever.co/v0/postings/${r.company}/${r.id}`, limits: { bytes: 2_000_000, ms: 8_000 } },
  "lever-eu": { url: (r) => `https://api.eu.lever.co/v0/postings/${r.company}/${r.id}`, limits: { bytes: 2_000_000, ms: 8_000 } },
  // Big boards really are this big: OpenAI's was 14.5 MB when we checked.
  ashby: { url: (r) => `https://api.ashbyhq.com/posting-api/job-board/${r.company}`, limits: { bytes: 24_000_000, ms: 15_000 } },
};

const text = z.string().nullish();
const Greenhouse = z.object({
  title: z.string(), company_name: text, content: z.string(), location: z.object({ name: text }).nullish(),
  first_published: text, application_deadline: text,
});
const Lever = z.object({
  text: z.string(), descriptionPlain: text, additionalPlain: text, createdAt: z.number().nullish(), workplaceType: text, country: text,
  categories: z.object({ location: text, allLocations: z.array(z.string()).nullish() }).nullish(),
  lists: z.array(z.object({ text: z.string(), content: z.string() })).nullish(),
});
const AshbyJob = z.object({
  id: z.string(), title: z.string(), location: text, isRemote: z.boolean().nullish(), workplaceType: text, publishedAt: text, descriptionPlain: text,
  descriptionHtml: text, secondaryLocations: z.array(z.object({ location: text })).nullish(),
  address: z.object({ postalAddress: z.object({ addressCountry: text }).nullish() }).nullish(),
});

const day = (value: string | number | null | undefined): Day | null => {
  const time = value ? new Date(value) : null;
  return time && !Number.isNaN(time.getTime()) ? time.toISOString().slice(0, 10) : null;
};
const WORKPLACE: Record<string, Workplace> = { remote: "remote", hybrid: "hybrid", onsite: "onsite" };
const workplace = (value: string | null | undefined): Workplace | null => WORKPLACE[(value ?? "").toLowerCase().replace(/[^a-z]/g, "")] ?? null;
const join = (parts: Array<string | null | undefined>): string | null => [...new Set(parts.filter((p): p is string => Boolean(p?.trim())))].join("; ") || null;

/** "acme-labs" to "Acme Labs", for boards that never say the company's name. */
export const companyName = (slug: string): string =>
  decodeURIComponent(slug.replace(/%(?![0-9a-f]{2})/gi, "")).replace(/[-_.]+/g, " ").replace(/\b\p{Ll}/gu, (c) => c.toUpperCase()).trim();

function fromGreenhouse(body: unknown, ref: JobRef): JobPost {
  const j = Greenhouse.parse(body);
  return {
    title: decodeEntities(j.title).trim(),
    company: j.company_name?.trim() || companyName(ref.company),
    location: j.location?.name?.trim() || null,
    workplace: null,
    // Greenhouse escapes its HTML once more than you would expect.
    post: htmlToText(decodeEntities(j.content)),
    postedOn: day(j.first_published),
    closesOn: day(j.application_deadline),
  };
}

function fromLever(body: unknown, ref: JobRef): JobPost {
  const j = Lever.parse(body);
  const lists = (j.lists ?? []).map((l) => `${l.text}\n${htmlToText(l.content)}`);
  return {
    title: j.text.trim(),
    company: companyName(ref.company),
    location: join(j.categories?.allLocations?.length ? j.categories.allLocations : [j.categories?.location]),
    workplace: workplace(j.workplaceType),
    post: [j.descriptionPlain, ...lists, j.additionalPlain].filter(Boolean).join("\n\n").trim(),
    postedOn: day(j.createdAt),
    closesOn: null,
  };
}

function fromAshby(body: unknown, ref: JobRef): JobPost | null {
  const { jobs } = z.object({ jobs: z.array(z.looseObject({ id: z.string() })) }).parse(body);
  const found = jobs.find((x) => x.id.toLowerCase() === ref.id);
  if (!found) return null;
  const j = AshbyJob.parse(found);
  const country = j.address?.postalAddress?.addressCountry;
  const places = join([j.location, ...(j.secondaryLocations ?? []).map((l) => l.location)]);
  return {
    title: j.title.trim(),
    company: companyName(ref.company),
    location: places && country && findPlaces(places).length === 0 ? `${places}, ${country}` : places,
    workplace: workplace(j.workplaceType) ?? (j.isRemote ? "remote" : null),
    post: j.descriptionPlain?.trim() || htmlToText(j.descriptionHtml ?? ""),
    postedOn: day(j.publishedAt),
    closesOn: null,
  };
}

export async function readJobPost(link: string, read: typeof readJson = readJson): Promise<JobResult> {
  const ref = parseJobLink(link);
  if (!ref) return { status: "unsupported" };
  const { url, limits } = ENDPOINT[ref.board];
  const page = /^https?:/i.test(link.trim()) ? link.trim() : `https://${link.trim()}`;
  const closed: JobResult = { status: "closed", company: companyName(ref.company), url: page };
  try {
    const { status, body } = await read(new URL(url(ref)), limits);
    if (status === 404) {
      // "Job not found" is an answer. "Board not found" only means we looked in the wrong place.
      const error = z.object({ error: z.string() }).safeParse(body);
      return error.success && /^(job|document) not found$/i.test(error.data.error) ? closed : { status: "unreachable" };
    }
    if (status !== 200) return { status: "unreachable" };
    const job = ref.board === "greenhouse" ? fromGreenhouse(body, ref) : ref.board === "ashby" ? fromAshby(body, ref) : fromLever(body, ref);
    return job ? { status: "open", job, url: page } : closed;
  } catch (error) {
    if (error instanceof FetchError || error instanceof z.ZodError) return { status: "unreachable" };
    throw error;
  }
}
