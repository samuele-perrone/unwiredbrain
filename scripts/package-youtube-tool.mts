/**
 * Builds the shareable zip of the Mac YouTube tool: `dist/Unwired-Brain-YouTube-Download.zip`.
 * The tool shares code with src/lib; this copies those files into the zip's own `lib/` and points the imports there,
 * so the zip runs on its own. Run: `npm run package:youtube`.
 */
import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const tool = join(root, "tools/youtube-download");
const dist = join(root, "dist");
const folder = "Unwired Brain YouTube Download";
const out = join(dist, folder);
const zip = join(dist, "Unwired-Brain-YouTube-Download.zip");

rmSync(out, { recursive: true, force: true });
rmSync(zip, { force: true });
mkdirSync(join(out, "lib"), { recursive: true });

for (const f of ["index.html", "package.json", "README.md", "YouTube Download.command"]) cpSync(join(tool, f), join(out, f));
chmodSync(join(out, "YouTube Download.command"), 0o755);
for (const f of ["youtube.ts", "ytdlp-core.ts", "brand-mark-svg.ts"]) cpSync(join(root, "src/lib", f), join(out, "lib", f));

const server = readFileSync(join(tool, "server.ts"), "utf8").replaceAll("../../src/lib/", "./lib/");
if (/from "\.\.\//.test(server)) throw new Error("server.ts still points into src/lib");
writeFileSync(join(out, "server.ts"), server);

execFileSync("zip", ["-qrX", zip, folder], { cwd: dist });
console.log(`Built ${zip}`);
