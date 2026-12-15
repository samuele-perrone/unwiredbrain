/**
 * Builds the shareable disk image of the Mac YouTube tool: `dist/Unwired-Brain-YouTube-Download.dmg` (macOS only: uses hdiutil).
 * The tool shares code with src/lib; this copies those files into the image's own `lib/` and points the imports there,
 * so it runs on its own. Run: `npm run package:youtube`.
 */
import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const tool = join(root, "tools/youtube-download");
const dist = join(root, "dist");
const folder = "Unwired Brain YouTube Download";
const stage = join(dist, "dmg");
const out = join(stage, folder);
const dmg = join(dist, "Unwired-Brain-YouTube-Download.dmg");

rmSync(stage, { recursive: true, force: true });
rmSync(dmg, { force: true });
rmSync(join(dist, "Unwired-Brain-YouTube-Download.zip"), { force: true });
mkdirSync(join(out, "lib"), { recursive: true });

for (const f of ["index.html", "package.json", "README.md", "YouTube Download.command"]) cpSync(join(tool, f), join(out, f));
chmodSync(join(out, "YouTube Download.command"), 0o755);
for (const f of ["youtube.ts", "ytdlp-core.ts", "brand-mark-svg.ts"]) cpSync(join(root, "src/lib", f), join(out, "lib", f));

const server = readFileSync(join(tool, "server.ts"), "utf8").replaceAll("../../src/lib/", "./lib/");
if (/from "\.\.\//.test(server)) throw new Error("server.ts still points into src/lib");
writeFileSync(join(out, "server.ts"), server);

// The image opens as a window with the tool's folder and an Applications shortcut to drag it onto.
symlinkSync("/Applications", join(stage, "Applications"));
execFileSync("hdiutil", ["create", "-quiet", "-volname", folder, "-srcfolder", stage, "-fs", "HFS+", "-format", "UDZO", "-ov", dmg]);
console.log(`Built ${dmg}`);
