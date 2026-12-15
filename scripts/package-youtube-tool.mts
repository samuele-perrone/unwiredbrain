/**
 * Builds the Mac YouTube tool as a single app, "Unwired Brain YouTube Download.app", inside a disk image
 * (`dist/Unwired-Brain-YouTube-Download.dmg`) with an Applications shortcut to drag it onto. macOS only (clang, hdiutil,
 * iconutil, codesign). The tool shares code with src/lib; this copies those files into the app and points the imports
 * there, so the app runs on its own. Run: `npm run package:youtube`.
 *
 * Signing, so the app opens straight away on any Mac (no "Apple could not verify" warning):
 * - Uses the "Developer ID Application" certificate in the keychain (or UB_SIGN_ID), with the hardened runtime.
 * - Notarizes with Apple and staples the ticket to the app and the disk image, using the notarytool keychain profile
 *   UB_NOTARY_PROFILE (default "youtube-download"; create it once with `xcrun notarytool store-credentials`).
 * - Without a certificate it falls back to an ad-hoc signature (macOS then asks once: Privacy & Security → Open Anyway).
 */
import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { MARK_DOT, MARK_PATHS, MARK_STROKE, MARK_VIEWBOX } from "../src/lib/brand-mark-svg.ts";

const APP_NAME = "Unwired Brain YouTube Download";
const VERSION = "1.2.0";

const root = join(import.meta.dirname, "..");
const tool = join(root, "tools/youtube-download");
const dist = join(root, "dist");
const stage = join(dist, "dmg");
const app = join(stage, `${APP_NAME}.app`);
const contents = join(app, "Contents");
const res = join(contents, "Resources");
const dmg = join(dist, "Unwired-Brain-YouTube-Download.dmg");

rmSync(stage, { recursive: true, force: true });
rmSync(dmg, { force: true });
for (const d of [join(contents, "MacOS"), join(res, "app", "lib")]) mkdirSync(d, { recursive: true });

// The tool itself, with its src/lib imports pointed at its own lib/ folder.
for (const f of ["index.html", "package.json", "README.md"]) cpSync(join(tool, f), join(res, "app", f));
for (const f of ["youtube.ts", "ytdlp-core.ts", "brand-mark-svg.ts"]) cpSync(join(root, "src/lib", f), join(res, "app", "lib", f));
const server = readFileSync(join(tool, "server.ts"), "utf8").replaceAll("../../src/lib/", "./lib/");
if (/from "\.\.\//.test(server)) throw new Error("server.ts still points into src/lib");
writeFileSync(join(res, "app", "server.ts"), server);

// A compiled launcher (Intel + Apple silicon) that runs Resources/launcher.sh: notarization needs a real binary.
cpSync(join(tool, "launcher.sh"), join(res, "launcher.sh"));
chmodSync(join(res, "launcher.sh"), 0o755);
execFileSync("clang", ["-arch", "arm64", "-arch", "x86_64", "-mmacosx-version-min=12.0", "-O2", "-Wall", "-o", join(contents, "MacOS", "launcher"), join(tool, "launcher.c")]);

writeFileSync(
  join(contents, "Info.plist"),
  `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>${APP_NAME}</string>
  <key>CFBundleDisplayName</key><string>${APP_NAME}</string>
  <key>CFBundleIdentifier</key><string>com.unwiredbrain.youtube-download</string>
  <key>CFBundleVersion</key><string>${VERSION}</string>
  <key>CFBundleShortVersionString</key><string>${VERSION}</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleExecutable</key><string>launcher</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>LSMinimumSystemVersion</key><string>12.0</string>
  <key>LSUIElement</key><true/>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSHumanReadableCopyright</key><string>Unwired Brain · unwiredbrain.com</string>
</dict>
</plist>
`,
);

// App icon: the brain mark on a white macOS-style tile, with a red download badge.
const [vx, vy, vw] = MARK_VIEWBOX.split(" ").map(Number);
const paths = MARK_PATHS.map((d) => `<path d="${d}"/>`).join("");
const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs><filter id="s" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="12" stdDeviation="14" flood-opacity=".28"/></filter></defs>
  <rect x="100" y="100" width="824" height="824" rx="185" fill="#ffffff" filter="url(#s)"/>
  <svg x="210" y="190" width="560" height="560" viewBox="${vx} ${vy} ${vw} ${vw}">
    <g fill="none" stroke="#0a0b0b" stroke-width="${MARK_STROKE}" stroke-linecap="round" stroke-linejoin="round">${paths}</g>
    <circle cx="${MARK_DOT.cx}" cy="${MARK_DOT.cy}" r="${MARK_DOT.r}" fill="#0a0b0b"/>
  </svg>
  <circle cx="740" cy="740" r="132" fill="#c4161c" stroke="#ffffff" stroke-width="22"/>
  <path d="M740 668 V800 M690 752 L740 802 L790 752" fill="none" stroke="#ffffff" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
const iconset = join(dist, "AppIcon.iconset");
rmSync(iconset, { recursive: true, force: true });
mkdirSync(iconset);
for (const size of [16, 32, 128, 256, 512]) {
  for (const scale of [1, 2]) {
    const px = size * scale;
    await sharp(Buffer.from(iconSvg)).resize(px, px).png().toFile(join(iconset, `icon_${size}x${size}${scale === 2 ? "@2x" : ""}.png`));
  }
}
execFileSync("iconutil", ["-c", "icns", iconset, "-o", join(res, "AppIcon.icns")]);
rmSync(iconset, { recursive: true, force: true });

// Sign: Developer ID + hardened runtime + secure timestamp when the certificate is here, else ad-hoc.
const identity =
  process.env.UB_SIGN_ID ||
  /"(Developer ID Application: [^"]+)"/.exec(execFileSync("security", ["find-identity", "-v", "-p", "codesigning"], { encoding: "utf8" }))?.[1];
const profile = process.env.UB_NOTARY_PROFILE || "youtube-download";
const run = (cmd: string, args: string[]) => execFileSync(cmd, args, { stdio: "inherit" });
if (identity) {
  console.log(`Signing with ${identity}`);
  run("codesign", ["--force", "--options", "runtime", "--timestamp", "--sign", identity, app]);
} else {
  console.warn("No Developer ID Application certificate: ad-hoc signature (macOS will ask once before opening).");
  run("codesign", ["--force", "--deep", "--sign", "-", app]);
}
run("codesign", ["--verify", "--deep", "--strict", app]);

let notarize = false;
if (identity && process.env.UB_NOTARIZE !== "0") {
  try {
    execFileSync("xcrun", ["notarytool", "history", "--keychain-profile", profile], { stdio: "ignore" });
    notarize = true;
  } catch {
    console.warn(`No notarytool profile "${profile}": signed but not notarized. See the comment at the top of this script.`);
  }
}
const notarizeAndStaple = (file: string, upload = file) => {
  console.log(`Notarizing ${upload.split("/").pop()} with Apple (usually 1-5 minutes)…`);
  run("xcrun", ["notarytool", "submit", upload, "--keychain-profile", profile, "--wait"]);
  run("xcrun", ["stapler", "staple", file]);
};
if (notarize) {
  // The app first (so it opens offline once copied out of the disk image), then the disk image itself.
  const zip = join(dist, "app-for-notary.zip");
  run("ditto", ["-c", "-k", "--keepParent", app, zip]);
  notarizeAndStaple(app, zip);
  rmSync(zip, { force: true });
}

// The disk image opens as a window with the app and an Applications shortcut to drag it onto.
symlinkSync("/Applications", join(stage, "Applications"));
execFileSync("hdiutil", ["create", "-quiet", "-volname", APP_NAME, "-srcfolder", stage, "-fs", "HFS+", "-format", "UDZO", "-ov", dmg]);
if (identity) run("codesign", ["--force", "--timestamp", "--sign", identity, dmg]);
if (notarize) notarizeAndStaple(dmg);
// The staging folder holds a link to /Applications: remove it so nothing (tsc, eslint, Spotlight) wanders in.
rmSync(stage, { recursive: true, force: true });
console.log(`Built ${dmg} (${APP_NAME}.app ${VERSION}; ${notarize ? "signed + notarized" : identity ? "signed, NOT notarized" : "ad-hoc signed"})`);
