// Copy the local prototype data (.data/db.json) into Neon.
// Run: npx dotenv -e .env.local -- npx tsx --conditions react-server scripts/migrate-to-neon.mts
// (or export DATABASE_URL first). Safe to re-run: rows are upserted by id.
import { readFileSync } from "fs";
import { readDB, updateDB, usingPostgres } from "../src/lib/store";
import type { DB } from "../src/lib/types";

if (!usingPostgres()) throw new Error("DATABASE_URL is not set.");
const local: DB = JSON.parse(readFileSync(".data/db.json", "utf8"));
await updateDB((db) => {
  const ids = new Set(db.stories.map((s) => s.id));
  db.stories.push(...local.stories.filter((s) => !ids.has(s.id)));
  const pids = new Set(db.posts.map((p) => p.id));
  db.posts.push(...local.posts.filter((p) => !pids.has(p.id)));
  if (!db.voice.length) db.voice = local.voice;
  db.x ??= local.x;
  db.lastIngestAt ??= local.lastIngestAt;
});
const after = await readDB();
console.log(`Neon now has ${after.stories.length} stories, ${after.posts.length} posts, ${after.voice.length} voice examples, X ${after.x ? "connected" : "not connected"}.`);
