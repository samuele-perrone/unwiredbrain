import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { neon } from "@neondatabase/serverless";
import type { ItemSnapshot } from "./feed";
import type { Reaction } from "./recommend";
import type { TopicId } from "./types";

/**
 * Readers' data: accounts (Google sign-in), likes/dislikes/stars, and click/view counts for the leaderboard.
 * Neon tables when DATABASE_URL is set (ub_users, ub_reactions, ub_events); otherwise a JSON file (.data/social.json,
 * or UB_SOCIAL_FILE for tests). An "actor" is a signed-in user id ("g:<google id>") or an anonymous id ("a:<random>").
 */

export interface User {
  id: string;
  email: string;
  name: string;
  picture?: string;
  /** Topics shown in this reader's feed; null = all. */
  topics: TopicId[] | null;
}

export interface Counts {
  clicks: number;
  views: number;
}

type EventKind = "click" | "view";

interface FileData {
  users: Record<string, User>;
  reactions: (Reaction & { actor: string; at: string })[];
  events: Record<string, { itemId: string; kind: EventKind; at: string }>;
}

const pgOn = () => Boolean(process.env.DATABASE_URL);
let _sql: ReturnType<typeof neon> | null = null;
let ready: Promise<unknown> | null = null;

async function sql() {
  _sql ??= neon(process.env.DATABASE_URL!);
  const q = _sql;
  ready ??= (async () => {
    await q`create table if not exists ub_users (id text primary key, email text not null default '', name text not null default '', picture text, topics jsonb, created_at timestamptz not null default now(), seen_at timestamptz not null default now())`;
    await q`create table if not exists ub_reactions (actor text not null, item_id text not null, vote smallint not null default 0, starred boolean not null default false, item jsonb not null, updated_at timestamptz not null default now(), primary key (actor, item_id))`;
    await q`create index if not exists ub_reactions_item on ub_reactions (item_id)`;
    await q`alter table ub_reactions add column if not exists starred_at timestamptz`;
    await q`create table if not exists ub_events (key text primary key, item_id text not null, kind text not null, at timestamptz not null default now())`;
    await q`create index if not exists ub_events_at on ub_events (at)`;
  })().catch((e) => {
    ready = null;
    throw e;
  });
  await ready;
  return q;
}

// ---------- JSON file ----------

const FILE = process.env.UB_SOCIAL_FILE ? path.resolve(process.cwd(), process.env.UB_SOCIAL_FILE) : path.join(process.cwd(), ".data", "social.json");
let chain: Promise<unknown> = Promise.resolve();

async function readFile(): Promise<FileData> {
  try {
    return { users: {}, reactions: [], events: {}, ...JSON.parse(await fs.readFile(FILE, "utf8")) };
  } catch {
    return { users: {}, reactions: [], events: {} };
  }
}

function updateFile<T>(fn: (d: FileData) => T): Promise<T> {
  const run = chain.then(async () => {
    const d = await readFile();
    const out = fn(d);
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.writeFile(FILE, JSON.stringify(d));
    return out;
  });
  chain = run.catch(() => undefined);
  return run;
}

// ---------- users ----------

const toUser = (r: Record<string, unknown>): User => ({
  id: r.id as string,
  email: r.email as string,
  name: r.name as string,
  picture: (r.picture as string) || undefined,
  topics: (r.topics as TopicId[] | null) ?? null,
});

export async function getUser(id: string): Promise<User | null> {
  if (!pgOn()) return (await readFile()).users[id] ?? null;
  const q = await sql();
  const rows = (await q`select * from ub_users where id = ${id}`) as Record<string, unknown>[];
  return rows[0] ? toUser(rows[0]) : null;
}

export async function upsertUser(u: Omit<User, "topics">): Promise<User> {
  if (!pgOn())
    return updateFile((d) => (d.users[u.id] = { ...u, topics: d.users[u.id]?.topics ?? null }));
  const q = await sql();
  const rows = (await q`insert into ub_users (id, email, name, picture) values (${u.id}, ${u.email}, ${u.name}, ${u.picture ?? null})
    on conflict (id) do update set email = excluded.email, name = excluded.name, picture = excluded.picture, seen_at = now()
    returning *`) as Record<string, unknown>[];
  return toUser(rows[0]);
}

export async function setTopics(id: string, topics: TopicId[] | null) {
  if (!pgOn())
    return void (await updateFile((d) => {
      if (d.users[id]) d.users[id].topics = topics;
    }));
  const q = await sql();
  await q`update ub_users set topics = ${topics ? JSON.stringify(topics) : null}::jsonb where id = ${id}`;
}

/** Deletes the account and everything it liked, disliked or starred. */
export async function deleteUser(id: string) {
  if (!pgOn())
    return void (await updateFile((d) => {
      delete d.users[id];
      d.reactions = d.reactions.filter((r) => r.actor !== id);
    }));
  const q = await sql();
  await q`delete from ub_reactions where actor = ${id}`;
  await q`delete from ub_users where id = ${id}`;
}

// ---------- reactions ----------

export async function getReactions(actor: string): Promise<Reaction[]> {
  if (!pgOn()) return (await readFile()).reactions.filter((r) => r.actor === actor).sort((a, b) => b.at.localeCompare(a.at));
  const q = await sql();
  const rows = (await q`select item_id, vote, starred, starred_at, item from ub_reactions where actor = ${actor} order by updated_at desc limit 500`) as Record<string, unknown>[];
  return rows.map((r) => ({
    itemId: r.item_id as string,
    vote: Number(r.vote) as Reaction["vote"],
    starred: Boolean(r.starred),
    ...(r.starred_at ? { starredAt: new Date(r.starred_at as string).toISOString() } : {}),
    item: r.item as ItemSnapshot,
  }));
}

/** Sets a like/dislike (vote) and/or the star on one item for one reader. Returns the new state. */
export async function react(actor: string, item: ItemSnapshot, change: { vote?: Reaction["vote"]; starred?: boolean }): Promise<Reaction> {
  if (!pgOn())
    return updateFile((d) => {
      let r = d.reactions.find((x) => x.actor === actor && x.itemId === item.id);
      if (!r) d.reactions.push((r = { actor, itemId: item.id, vote: 0, starred: false, item, at: "" }));
      const now = new Date().toISOString();
      if (change.starred === true && !r.starred) r.starredAt = now;
      if (change.starred === false) delete r.starredAt;
      if (change.vote !== undefined) r.vote = change.vote;
      if (change.starred !== undefined) r.starred = change.starred;
      Object.assign(r, { item, at: now });
      if (!r.vote && !r.starred) d.reactions = d.reactions.filter((x) => x !== r);
      return { itemId: r.itemId, vote: r.vote, starred: r.starred, starredAt: r.starredAt, item };
    });
  const q = await sql();
  const rows = (await q`insert into ub_reactions (actor, item_id, vote, starred, item, starred_at)
    values (${actor}, ${item.id}, ${change.vote ?? 0}, ${change.starred ?? false}, ${JSON.stringify(item)}::jsonb, ${change.starred ? new Date().toISOString() : null}::timestamptz)
    on conflict (actor, item_id) do update set
      vote = coalesce(${change.vote ?? null}::smallint, ub_reactions.vote),
      starred = coalesce(${change.starred ?? null}::boolean, ub_reactions.starred),
      starred_at = case when ${change.starred ?? null}::boolean is null then ub_reactions.starred_at
                        when ${change.starred ?? null}::boolean then coalesce(ub_reactions.starred_at, now()) else null end,
      item = excluded.item, updated_at = now()
    returning vote, starred`) as Record<string, unknown>[];
  const out = { itemId: item.id, vote: Number(rows[0].vote) as Reaction["vote"], starred: Boolean(rows[0].starred), item };
  if (!out.vote && !out.starred) await q`delete from ub_reactions where actor = ${actor} and item_id = ${item.id}`;
  return out;
}

/** After signing in, the reactions made before (anonymously on this device) move to the account. */
export async function mergeActor(from: string, to: string) {
  if (from === to) return;
  if (!pgOn())
    return void (await updateFile((d) => {
      const mine = new Set(d.reactions.filter((r) => r.actor === to).map((r) => r.itemId));
      d.reactions = d.reactions.filter((r) => r.actor !== from || !mine.has(r.itemId));
      for (const r of d.reactions) if (r.actor === from) r.actor = to;
    }));
  const q = await sql();
  await q`update ub_reactions r set actor = ${to} where actor = ${from}
    and not exists (select 1 from ub_reactions m where m.actor = ${to} and m.item_id = r.item_id)`;
  await q`delete from ub_reactions where actor = ${from}`;
}

/** Likes per item (shown on the cards). */
export async function likeCounts(ids: string[]): Promise<Map<string, number>> {
  if (!ids.length) return new Map();
  if (!pgOn()) {
    const m = new Map<string, number>();
    for (const r of (await readFile()).reactions) if (r.vote === 1 && ids.includes(r.itemId)) m.set(r.itemId, (m.get(r.itemId) ?? 0) + 1);
    return m;
  }
  const q = await sql();
  const rows = (await q`select item_id, count(*)::int n from ub_reactions where vote = 1 and item_id = any(${ids}) group by item_id`) as Record<string, unknown>[];
  return new Map(rows.map((r) => [r.item_id as string, Number(r.n)]));
}

// ---------- clicks and views (leaderboard) ----------

/** One count per reader per item per kind per day: `key` is an anonymous hash, so no cookie is needed. */
export async function recordEvent(key: string, itemId: string, kind: EventKind) {
  if (!pgOn())
    return void (await updateFile((d) => {
      d.events[key] ??= { itemId, kind, at: new Date().toISOString() };
    }));
  const q = await sql();
  await q`insert into ub_events (key, item_id, kind) values (${key}, ${itemId}, ${kind}) on conflict (key) do nothing`;
}

export async function counts(hours: number): Promise<Map<string, Counts>> {
  const m = new Map<string, Counts>();
  const bump = (id: string, kind: string, n: number) => {
    const c = m.get(id) ?? { clicks: 0, views: 0 };
    if (kind === "click") c.clicks += n;
    else c.views += n;
    m.set(id, c);
  };
  if (!pgOn()) {
    const since = Date.now() - hours * 3600e3;
    for (const e of Object.values((await readFile()).events)) if (Date.parse(e.at) > since) bump(e.itemId, e.kind, 1);
    return m;
  }
  const q = await sql();
  const rows = (await q`select item_id, kind, count(*)::int n from ub_events where at > now() - make_interval(hours => ${hours}) group by item_id, kind`) as Record<string, unknown>[];
  for (const r of rows) bump(r.item_id as string, r.kind as string, Number(r.n));
  return m;
}

/** Keeps two weeks of click/view counts. */
export async function pruneEvents() {
  if (!pgOn())
    return void (await updateFile((d) => {
      const since = Date.now() - 14 * 864e5;
      for (const [k, e] of Object.entries(d.events)) if (Date.parse(e.at) < since) delete d.events[k];
    }));
  const q = await sql();
  await q`delete from ub_events where at < now() - interval '14 days'`;
}
