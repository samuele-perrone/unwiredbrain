import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { connection } from "next/server";
import type { DB } from "./types";

/**
 * Storage with one API for the whole app: readDB() and updateDB(fn).
 * - DATABASE_URL set (Vercel + Neon): Postgres tables with one JSONB row per record.
 * - Not set (local dev without a database): a JSON file in .data/.
 */
const EMPTY: DB = { stories: [], posts: [], voice: [] };

let queue: Promise<unknown> = Promise.resolve();
function serial<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job);
  queue = run.catch(() => undefined);
  return run;
}

export function newId(): string {
  return crypto.randomUUID().slice(0, 12);
}

// ---------- Postgres (Neon) ----------

let _sql: NeonQueryFunction<false, false> | null = null;
let schemaReady: Promise<unknown> | null = null;

function sql() {
  _sql ??= neon(process.env.DATABASE_URL!);
  return _sql;
}

async function ensureSchema() {
  const q = sql();
  schemaReady ??= Promise.all([
    q`create table if not exists ub_stories (id text primary key, data jsonb not null, updated_at timestamptz not null default now())`,
    q`create table if not exists ub_posts (id text primary key, data jsonb not null, updated_at timestamptz not null default now())`,
    q`create table if not exists ub_kv (key text primary key, value jsonb, updated_at timestamptz not null default now())`,
  ]).catch((e) => {
    schemaReady = null; // don't cache a failure
    throw e;
  });
  await schemaReady;
}

/** Database reads are request-time data: never run them while Next.js prerenders at build time. */
async function atRequestTime() {
  try {
    await connection();
  } catch {
    // Outside a Next.js request (scripts, scheduled function internals): nothing to wait for.
  }
}

async function pgRead(): Promise<DB> {
  await atRequestTime();
  const q = sql();
  await ensureSchema();
  const [stories, posts, kv] = await Promise.all([
    q`select data from ub_stories`,
    q`select data from ub_posts`,
    q`select key, value from ub_kv`,
  ]);
  const k = Object.fromEntries(kv.map((r) => [r.key as string, r.value]));
  return {
    stories: stories.map((r) => r.data),
    posts: posts.map((r) => r.data),
    voice: k.voice ?? [],
    x: k.x ?? undefined,
    meta: k.meta ?? undefined,
    lastIngestAt: k.lastIngestAt ?? undefined,
  } as DB;
}

type Row = { id: string };
async function syncTable(table: "ub_stories" | "ub_posts", before: Row[], after: Row[]) {
  const q = sql();
  const prev = new Map(before.map((r) => [r.id, JSON.stringify(r)]));
  const changed = after.filter((r) => prev.get(r.id) !== JSON.stringify(r));
  const keep = new Set(after.map((r) => r.id));
  const removed = before.filter((r) => !keep.has(r.id)).map((r) => r.id);
  const payload = JSON.stringify(changed);
  if (changed.length) {
    if (table === "ub_stories")
      await q`insert into ub_stories (id, data) select x->>'id', x from jsonb_array_elements(${payload}::jsonb) x
              on conflict (id) do update set data = excluded.data, updated_at = now()`;
    else
      await q`insert into ub_posts (id, data) select x->>'id', x from jsonb_array_elements(${payload}::jsonb) x
              on conflict (id) do update set data = excluded.data, updated_at = now()`;
  }
  if (removed.length) {
    if (table === "ub_stories") await q`delete from ub_stories where id = any(${removed})`;
    else await q`delete from ub_posts where id = any(${removed})`;
  }
}

async function syncKv(key: string, before: unknown, after: unknown) {
  if (JSON.stringify(before) === JSON.stringify(after)) return;
  const q = sql();
  if (after === undefined) await q`delete from ub_kv where key = ${key}`;
  else
    await q`insert into ub_kv (key, value) values (${key}, ${JSON.stringify(after)}::jsonb)
            on conflict (key) do update set value = excluded.value, updated_at = now()`;
}

async function pgUpdate<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  const before = await pgRead();
  const db = structuredClone(before);
  const result = await fn(db);
  await Promise.all([
    syncTable("ub_stories", before.stories, db.stories),
    syncTable("ub_posts", before.posts, db.posts),
    syncKv("voice", before.voice, db.voice),
    syncKv("x", before.x, db.x),
    syncKv("meta", before.meta, db.meta),
    syncKv("lastIngestAt", before.lastIngestAt, db.lastIngestAt),
  ]);
  return result;
}

// ---------- JSON file (local) ----------

// UB_DATA_FILE lets end-to-end tests run against a fixture instead of real data.
const FILE = process.env.UB_DATA_FILE ? path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.UB_DATA_FILE) : path.join(/* turbopackIgnore: true */ process.cwd(), ".data", "db.json");

async function fileRead(): Promise<DB> {
  try {
    return { ...EMPTY, ...JSON.parse(await fs.readFile(FILE, "utf8")) };
  } catch {
    return structuredClone(EMPTY);
  }
}

async function fileUpdate<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  const db = await fileRead();
  const result = await fn(db);
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(db, null, 2));
  return result;
}

// ---------- public API ----------

/**
 * What the public site needs, lighter to load: stories from the last 6 days (the feed shows 4) (plus any a take is about), without the
 * stored article text and AI results, and the posts. `{ cached: true }` when called inside a "use cache" function
 * (which must not wait for a request).
 */
export async function readPublic({ cached = false } = {}): Promise<Pick<DB, "stories" | "posts" | "lastIngestAt">> {
  if (!usingPostgres()) {
    const db = await fileRead();
    return { stories: db.stories, posts: db.posts, lastIngestAt: db.lastIngestAt };
  }
  if (!cached) await atRequestTime();
  const q = sql();
  await ensureSchema();
  const [stories, posts, kv] = await Promise.all([
    q`select data - 'articleText' - 'clean' - 'drafts' as data from ub_stories
      where (data->>'publishedAt')::timestamptz > now() - interval '6 days' or id in (select data->>'storyId' from ub_posts)`,
    q`select data from ub_posts`,
    q`select value from ub_kv where key = 'lastIngestAt'`,
  ]);
  return { stories: stories.map((r) => r.data), posts: posts.map((r) => r.data), lastIngestAt: kv[0]?.value ?? undefined } as Pick<DB, "stories" | "posts" | "lastIngestAt">;
}

export const usingPostgres = () => Boolean(process.env.DATABASE_URL);

export function readDB(): Promise<DB> {
  return usingPostgres() ? pgRead() : fileRead();
}

/** Serialised read-modify-write so concurrent actions in one instance don't clobber each other. */
export function updateDB<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  return serial(() => (usingPostgres() ? pgUpdate(fn) : fileUpdate(fn)));
}
