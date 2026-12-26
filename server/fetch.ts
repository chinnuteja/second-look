import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

/** The only places this server will ever read a job from. */
export const JOB_HOSTS = new Set(["boards-api.greenhouse.io", "api.lever.co", "api.eu.lever.co", "api.ashbyhq.com"]);

const inside = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) inside.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [["::", 127], ["64:ff9b::", 96], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]] as const) inside.addSubnet(net, bits, "ipv6");

export function isPrivateAddress(address: string): boolean {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1];
  const ip = mapped ?? address;
  const family = isIP(ip);
  return family === 0 || inside.check(ip, family === 4 ? "ipv4" : "ipv6");
}

export class FetchError extends Error {
  constructor(readonly code: "blocked" | "too_large" | "unreachable") {
    super(code);
  }
}

type Resolve = (host: string) => Promise<Array<{ address: string }>>;
const resolveAll: Resolve = (host) => lookup(host, { all: true });

/** Known host, https, public address, or it does not happen. */
export async function assertAllowed(url: URL, resolve: Resolve = resolveAll): Promise<void> {
  if (url.protocol !== "https:" || url.port || url.username || url.password || !JOB_HOSTS.has(url.hostname)) throw new FetchError("blocked");
  let addresses;
  try {
    addresses = await resolve(url.hostname);
  } catch {
    throw new FetchError("unreachable");
  }
  if (addresses.length === 0 || addresses.some(({ address }) => isPrivateAddress(address))) throw new FetchError("blocked");
}

export interface Limits {
  bytes: number;
  ms: number;
}

/** Read JSON with a hard stop on size and time. Redirects are never followed. */
export async function readJson(
  url: URL,
  { bytes, ms }: Limits,
  deps: { fetch?: typeof fetch; resolve?: Resolve } = {},
): Promise<{ status: number; body: unknown }> {
  await assertAllowed(url, deps.resolve);
  try {
    const res = await (deps.fetch ?? fetch)(url, {
      redirect: "error",
      signal: AbortSignal.timeout(ms),
      headers: { accept: "application/json", "user-agent": "second-look" },
      cache: "no-store",
    });
    if (Number(res.headers.get("content-length") ?? 0) > bytes) throw new FetchError("too_large");
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.byteLength;
      if (size > bytes) throw new FetchError("too_large");
      chunks.push(chunk);
    }
    const text = Buffer.concat(chunks).toString("utf8");
    let body: unknown = null;
    try {
      body = JSON.parse(text);
    } catch {
      // Some boards answer 404 in plain text.
    }
    return { status: res.status, body };
  } catch (error) {
    throw error instanceof FetchError ? error : new FetchError("unreachable");
  }
}
