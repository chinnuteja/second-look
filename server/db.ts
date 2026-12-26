import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import postgres, { type Sql } from "postgres";
import { FLOW_COOKIE } from "./tsenta-auth.ts";

const COOKIE = "second-look-id";
const KEEP_DAYS = 90;

let sql: Sql | undefined;
let ready: Promise<unknown> | undefined;

/** One table, one row per visitor, made on first use so there is nothing to set up. */
async function db(): Promise<Sql | null> {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  sql ??= postgres(url, { max: 3, idle_timeout: 20, connect_timeout: 10, prepare: false, onnotice: () => {} });
  ready ??= sql`
    create table if not exists second_look_visitors (
      id_hash text primary key,
      state jsonb not null,
      updated_at timestamptz not null default now()
    )`.catch((error: unknown) => {
    ready = undefined;
    throw error;
  });
  await ready;
  return sql;
}

/** The database holds a hash, so a copy of it cannot be used to open anyone's data. */
const hash = (id: string) => createHash("sha256").update(id).digest("hex");

async function currentId(): Promise<string | null> {
  const id = (await cookies()).get(COOKIE)?.value;
  return id && /^[\w-]{43}$/.test(id) ? id : null;
}

export async function loadState(): Promise<{ state: unknown } | null> {
  const store = await db();
  if (!store) return null;
  const id = await currentId();
  if (!id) return { state: null };
  const [row] = await store<{ state: unknown }[]>`select state from second_look_visitors where id_hash = ${hash(id)}`;
  return { state: row?.state ?? null };
}

type Json = Parameters<Sql["json"]>[0];

export async function saveState(state: Json): Promise<boolean> {
  const store = await db();
  if (!store) return false;
  let id = await currentId();
  if (!id) {
    id = randomBytes(32).toString("base64url");
    (await cookies()).set(COOKIE, id, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: KEEP_DAYS * 86_400,
    });
  }
  await store`
    insert into second_look_visitors (id_hash, state) values (${hash(id)}, ${store.json(state)})
    on conflict (id_hash) do update set state = excluded.state, updated_at = now()`;
  await store`delete from second_look_visitors where updated_at < now() - make_interval(days => ${KEEP_DAYS})`;
  return true;
}

export async function deleteState(): Promise<void> {
  const jar = await cookies();
  const id = await currentId();
  const store = await db();
  if (store && id) await store`delete from second_look_visitors where id_hash = ${hash(id)}`;
  for (const { name } of jar.getAll()) if (name.startsWith("second-look")) jar.delete(name);
  jar.delete({ name: FLOW_COOKIE, path: "/api/tsenta" });
}
