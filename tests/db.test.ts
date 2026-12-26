import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

/** A real Postgres engine, running inside the test. */
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (n: string) => (jar.has(n) ? { name: n, value: jar.get(n) } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (n: string, v: string) => jar.set(n, v),
    delete: (n: string | { name: string }) => jar.delete(typeof n === "string" ? n : n.name),
  }),
}));

let pg: PGlite, server: PGLiteSocketServer;
let db: typeof import("../server/db.ts");
beforeAll(async () => {
  pg = await PGlite.create();
  server = new PGLiteSocketServer({ db: pg, port: 54329, host: "127.0.0.1", maxConnections: 5 });
  await server.start();
  vi.stubEnv("DATABASE_URL", "postgres://postgres:postgres@127.0.0.1:54329/postgres?sslmode=disable");
  db = await import("../server/db.ts");
}, 40_000);
afterAll(async () => {
  await server.stop();
  await pg.close();
});

const rows = async () => (await pg.query<{ id_hash: string; state: unknown }>("select id_hash, state from second_look_visitors")).rows;

it("starts empty, saves, loads and changes", async () => {
  expect(await db.loadState()).toEqual({ state: null });
  await db.saveState({ version: 1, news: ["a"] });
  expect(await db.loadState()).toEqual({ state: { version: 1, news: ["a"] } });
  await db.saveState({ version: 1, news: ["b"] });
  expect(await db.loadState()).toEqual({ state: { version: 1, news: ["b"] } });
  expect(await rows()).toHaveLength(1);
});
it("keeps a hash, never the id itself", async () => {
  expect((await rows())[0]!.id_hash).not.toBe(jar.get("second-look-id"));
  expect((await rows())[0]!.id_hash).toMatch(/^[0-9a-f]{64}$/);
});
it("forgets people who stay away for 90 days", async () => {
  await pg.query("insert into second_look_visitors values ('old', '{}', now() - interval '91 days')");
  await db.saveState({ version: 1 });
  expect((await rows()).some((r) => r.id_hash === "old")).toBe(false);
});
it("deletes everything, the Tsenta sign-in included", async () => {
  jar.set("second-look-tsenta", "sealed");
  jar.set("something-else", "stays");
  await db.deleteState();
  expect(await rows()).toHaveLength(0);
  expect([...jar.keys()]).toEqual(["something-else"]);
});
