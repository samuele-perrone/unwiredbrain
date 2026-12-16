import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { neon } from "@neondatabase/serverless";
import type { ItemSnapshot } from "./feed";
import type { Reaction } from "./recommend";
import type { TopicId } from "./types";
import type { EventRow } from "./insights";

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
  /** When they opted in to the weekly roundup email (null = not opted in). */
  roundupAt?: string | null;
  /** When they opted in to offers from partners (null = not opted in). */
  partnersAt?: string | null;
  createdAt?: string;
}

export interface Counts {
  clicks: number;
  views: number;
}

type EventKind = "click" | "view" | "search";
export interface EventMeta {
  topic?: string;
  source?: string;
}

interface FileData {
  users: Record<string, User>;
  reactions: (Reaction & { actor: string; at: string })[];
  events: Record<string, { itemId: string; kind: EventKind; at: string } & EventMeta>;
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
    await q`alter table ub_events add column if not exists topic text`;
    await q`alter table ub_events add column if not exists source text`;
    await q`alter table ub_users add column if not exists roundup_at timestamptz`;
    await q`alter table ub_users add column if not exists partners_at timestamptz`;
  })().catch((e) => {
    ready = null;
    throw e;
  });
  await ready;
  return q;
}

// ---------- JSON file ----------

const FILE = process.env.UB_SOCIAL_FILE ? path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.UB_SOCIAL_FILE) : path.join(/* turbopackIgnore: true */ process.cwd(), ".data", "social.json");
let chain: Promise<unknown> = Promise.resolve();

async function readFile(): Promise<FileData> {
  try {
    return { users: {}, reactions: [], events: {}, ...JSON.parse(await fs.readFile(FILE, "utf8")) };
  } catch {
    return { users: {}, reactions: [], events: {} };
  }
}

/**
 * A lock directory shared by every copy of this module (Next bundles pages, actions and routes separately, each with
 * its own `chain`), so their read-modify-writes can't overwrite each other. Stale after 5 seconds.
 */
async function withLock<T>(job: () => Promise<T>): Promise<T> {
  const lock = `${FILE}.lock`;
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  for (let i = 0; ; i++) {
    try {
      await fs.mkdir(lock);
      break;
    } catch {
      const age = await fs.stat(lock).then((st) => Date.now() - st.mtimeMs, () => 0);
      if (age > 5000) await fs.rm(lock, { recursive: true, force: true });
      else await new Promise((r) => setTimeout(r, 5 + (i % 10)));
    }
  }
  try {
    return await job();
  } finally {
    await fs.rm(lock, { recursive: true, force: true });
  }
}

function updateFile<T>(fn: (d: FileData) => T): Promise<T> {
  const run = chain.then(() =>
    withLock(async () => {
      const d = await readFile();
      const out = fn(d);
      // Write a temporary file then rename it, so a read never sees a half-written file.
      const tmp = `${FILE}.${process.pid}.${crypto.randomUUID()}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(d));
      await fs.rename(tmp, FILE);
      return out;
    }),
  );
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
  roundupAt: r.roundup_at ? new Date(r.roundup_at as string).toISOString() : null,
  partnersAt: r.partners_at ? new Date(r.partners_at as string).toISOString() : null,
  createdAt: r.created_at ? new Date(r.created_at as string).toISOString() : undefined,
});

export async function getUser(id: string): Promise<User | null> {
  if (!pgOn()) return (await readFile()).users[id] ?? null;
  const q = await sql();
  const rows = (await q`select * from ub_users where id = ${id}`) as Record<string, unknown>[];
  return rows[0] ? toUser(rows[0]) : null;
}

export async function upsertUser(u: Omit<User, "topics">): Promise<User> {
  if (!pgOn())
    return updateFile((d) => (d.users[u.id] = { createdAt: new Date().toISOString(), ...d.users[u.id], ...u, topics: d.users[u.id]?.topics ?? null }));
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

/** Email opt-ins (UK law: explicit, recorded with the time; untick to withdraw). Keeps the first opt-in time. */
export async function setEmailPrefs(id: string, prefs: { roundup: boolean; partners: boolean }) {
  const now = new Date().toISOString();
  if (!pgOn())
    return void (await updateFile((d) => {
      const u = d.users[id];
      if (!u) return;
      u.roundupAt = prefs.roundup ? (u.roundupAt ?? now) : null;
      u.partnersAt = prefs.partners ? (u.partnersAt ?? now) : null;
    }));
  const q = await sql();
  await q`update ub_users set
    roundup_at = case when ${prefs.roundup} then coalesce(roundup_at, now()) else null end,
    partners_at = case when ${prefs.partners} then coalesce(partners_at, now()) else null end
    where id = ${id}`;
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
export async function recordEvent(key: string, itemId: string, kind: EventKind, meta: EventMeta = {}) {
  if (!pgOn())
    return void (await updateFile((d) => {
      d.events[key] ??= { itemId, kind, at: new Date().toISOString(), ...meta };
    }));
  const q = await sql();
  await q`insert into ub_events (key, item_id, kind, topic, source) values (${key}, ${itemId}, ${kind}, ${meta.topic ?? null}, ${meta.source ?? null})
    on conflict (key) do nothing`;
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
    for (const e of Object.values((await readFile()).events)) if (e.kind !== "search" && Date.parse(e.at) > since) bump(e.itemId, e.kind, 1);
    return m;
  }
  const q = await sql();
  const rows = (await q`select item_id, kind, count(*)::int n from ub_events where kind <> 'search' and at > now() - make_interval(hours => ${hours}) group by item_id, kind`) as Record<string, unknown>[];
  for (const r of rows) bump(r.item_id as string, r.kind as string, Number(r.n));
  return m;
}

/** Keeps 90 days of click/view/search counts (for the Insights trends). */
export async function pruneEvents() {
  if (!pgOn())
    return void (await updateFile((d) => {
      const since = Date.now() - 90 * 864e5;
      for (const [k, e] of Object.entries(d.events)) if (Date.parse(e.at) < since) delete d.events[k];
    }));
  const q = await sql();
  await q`delete from ub_events where at < now() - interval '90 days'`;
}

// ---------- Studio → Insights ----------

/** Daily counts per kind / topic / outlet / search term over the last `days` days. */
export async function eventRows(days: number): Promise<EventRow[]> {
  if (!pgOn()) {
    const since = Date.now() - days * 864e5;
    const m = new Map<string, EventRow>();
    for (const e of Object.values((await readFile()).events)) {
      if (Date.parse(e.at) < since) continue;
      const row = { day: e.at.slice(0, 10), kind: e.kind, topic: e.topic ?? null, source: e.source ?? null, q: e.kind === "search" ? e.itemId : null };
      const k = JSON.stringify(row);
      const r = m.get(k) ?? { ...row, n: 0 };
      r.n++;
      m.set(k, r);
    }
    return [...m.values()];
  }
  const q = await sql();
  const rows = (await q`select to_char(at at time zone 'UTC', 'YYYY-MM-DD') as day, kind, topic, source,
      case when kind = 'search' then item_id end as q, count(*)::int as n
    from ub_events where at > now() - make_interval(days => ${days}) group by 1, 2, 3, 4, 5`) as Record<string, unknown>[];
  return rows.map((r) => ({ day: r.day as string, kind: r.kind as EventRow["kind"], topic: r.topic as string | null, source: r.source as string | null, q: r.q as string | null, n: Number(r.n) }));
}

export interface Audience {
  accounts: number;
  new7: number;
  new30: number;
  roundup: number;
  partners: number;
  /** Devices that reacted without an account. */
  devices: number;
  likes: number;
  dislikes: number;
  stars: number;
  /** Per topic: signed-in readers who liked or starred it, and how many of them accept partner offers. */
  segments: { topic: string; readers: number; partners: number }[];
}

export async function audience(): Promise<Audience> {
  const now = Date.now();
  if (!pgOn()) {
    const d = await readFile();
    const users = Object.values(d.users);
    const seg = new Map<string, { readers: Set<string>; partners: Set<string> }>();
    for (const r of d.reactions) {
      if (!r.actor.startsWith("g:") || !(r.vote === 1 || r.starred)) continue;
      const s = seg.get(r.item.topic) ?? { readers: new Set(), partners: new Set() };
      s.readers.add(r.actor);
      if (d.users[r.actor]?.partnersAt) s.partners.add(r.actor);
      seg.set(r.item.topic, s);
    }
    const age = (u: User) => now - Date.parse(u.createdAt ?? new Date(0).toISOString());
    return {
      accounts: users.length,
      new7: users.filter((u) => age(u) < 7 * 864e5).length,
      new30: users.filter((u) => age(u) < 30 * 864e5).length,
      roundup: users.filter((u) => u.roundupAt).length,
      partners: users.filter((u) => u.partnersAt).length,
      devices: new Set(d.reactions.filter((r) => r.actor.startsWith("a:")).map((r) => r.actor)).size,
      likes: d.reactions.filter((r) => r.vote === 1).length,
      dislikes: d.reactions.filter((r) => r.vote === -1).length,
      stars: d.reactions.filter((r) => r.starred).length,
      segments: [...seg].map(([topic, s]) => ({ topic, readers: s.readers.size, partners: s.partners.size })).sort((a, b) => b.readers - a.readers),
    };
  }
  const q = await sql();
  const [u, r, seg] = await Promise.all([
    q`select count(*)::int accounts,
        count(*) filter (where created_at > now() - interval '7 days')::int new7,
        count(*) filter (where created_at > now() - interval '30 days')::int new30,
        count(roundup_at)::int roundup, count(partners_at)::int partners from ub_users`,
    q`select count(distinct actor) filter (where actor like 'a:%')::int devices,
        count(*) filter (where vote = 1)::int likes, count(*) filter (where vote = -1)::int dislikes,
        count(*) filter (where starred)::int stars from ub_reactions`,
    q`select r.item->>'topic' topic, count(distinct r.actor)::int readers, count(distinct r.actor) filter (where u.partners_at is not null)::int partners
        from ub_reactions r join ub_users u on u.id = r.actor where r.vote = 1 or r.starred group by 1 order by 2 desc`,
  ]);
  const a = (u as Record<string, number>[])[0];
  const b = (r as Record<string, number>[])[0];
  return { ...a, ...b, segments: (seg as Record<string, unknown>[]).map((s) => ({ topic: s.topic as string, readers: Number(s.readers), partners: Number(s.partners) })) } as Audience;
}

/** Readers who opted in to an email, with their 3 favourite topics (from likes and stars): the CSV export. */
export async function leads(): Promise<{ email: string; name: string; createdAt?: string; roundupAt: string | null; partnersAt: string | null; topics: string[] }[]> {
  let users: User[];
  let likes: { actor: string; topic: string }[];
  if (!pgOn()) {
    const d = await readFile();
    users = Object.values(d.users);
    likes = d.reactions.filter((r) => r.vote === 1 || r.starred).map((r) => ({ actor: r.actor, topic: r.item.topic }));
  } else {
    const q = await sql();
    users = ((await q`select * from ub_users where roundup_at is not null or partners_at is not null order by created_at`) as Record<string, unknown>[]).map(toUser);
    likes = (await q`select actor, item->>'topic' topic from ub_reactions where (vote = 1 or starred) and actor like 'g:%'`) as { actor: string; topic: string }[];
  }
  return users
    .filter((u) => u.roundupAt || u.partnersAt)
    .map((u) => {
      const n = new Map<string, number>();
      for (const l of likes) if (l.actor === u.id) n.set(l.topic, (n.get(l.topic) ?? 0) + 1);
      return {
        email: u.email,
        name: u.name,
        createdAt: u.createdAt,
        roundupAt: u.roundupAt ?? null,
        partnersAt: u.partnersAt ?? null,
        topics: [...n].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t),
      };
    });
}
