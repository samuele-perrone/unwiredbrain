import { describe, expect, it } from "vitest";
import { allOptions, attachmentHeader, clipSuffix, cookiesText, formatDuration, friendlyError, optionById, optionsFor, parseTime, trimRange, youtubeId, ytDlpArgs } from "@/lib/youtube";

const tools = { ffmpeg: "/x/ffmpeg", node: "/x/node" };

describe("youtubeId", () => {
  it.each([
    ["https://www.youtube.com/watch?v=jNQXAC9IVRw", "jNQXAC9IVRw"],
    ["https://youtube.com/watch?v=jNQXAC9IVRw&t=10s&list=PL123", "jNQXAC9IVRw"],
    ["https://m.youtube.com/watch?v=jNQXAC9IVRw", "jNQXAC9IVRw"],
    ["https://music.youtube.com/watch?v=jNQXAC9IVRw", "jNQXAC9IVRw"],
    ["https://youtu.be/jNQXAC9IVRw?si=abc", "jNQXAC9IVRw"],
    ["https://www.youtube.com/shorts/jNQXAC9IVRw", "jNQXAC9IVRw"],
    ["https://www.youtube.com/live/jNQXAC9IVRw?feature=share", "jNQXAC9IVRw"],
    ["https://www.youtube.com/embed/jNQXAC9IVRw", "jNQXAC9IVRw"],
    ["  https://youtu.be/jNQXAC9IVRw  ", "jNQXAC9IVRw"],
  ])("reads %s", (url, id) => expect(youtubeId(url)).toBe(id));

  it.each([
    "jNQXAC9IVRw",
    "https://vimeo.com/123",
    "https://evil.com/watch?v=jNQXAC9IVRw",
    "https://youtube.com.evil.com/watch?v=jNQXAC9IVRw",
    "https://www.youtube.com/watch?v=short",
    "https://www.youtube.com/watch?v=jNQXAC9IVRw;rm",
    "https://www.youtube.com/@unwired_brain",
    "javascript:alert(1)",
    "ftp://youtube.com/watch?v=jNQXAC9IVRw",
  ])("rejects %s", (url) => expect(youtubeId(url)).toBeNull());
});

describe("download options", () => {
  it("offers only the picture sizes the video has, plus best, WebM and four audio formats", () => {
    const ids = optionsFor([144, 240, 360, 480, 720, 1080]).map((o) => o.id);
    expect(ids).toEqual(["mp4-best", "mp4-1080", "mp4-720", "mp4-480", "mp4-360", "webm", "mp3", "m4a", "opus", "wav"]);
    expect(optionsFor([144, 240]).map((o) => o.id)).toEqual(["mp4-best", "webm", "mp3", "m4a", "opus", "wav"]);
    expect(optionsFor([360, 2160]).some((o) => o.id === "mp4-2160")).toBe(true);
    // Unusual heights (letterboxed 1080p = 1072) still count.
    expect(optionsFor([1072]).some((o) => o.id === "mp4-1080")).toBe(true);
  });

  it("knows every option by id and nothing else", () => {
    for (const o of allOptions()) expect(optionById(o.id)).toEqual(o);
    expect(optionById("exe")).toBeUndefined();
  });
});

describe("ytDlpArgs", () => {
  it("builds the URL from the id, never from what was typed", () => {
    const args = ytDlpArgs(optionById("mp3")!, "jNQXAC9IVRw", "/tmp/a", tools);
    expect(args.at(-1)).toBe("https://www.youtube.com/watch?v=jNQXAC9IVRw");
    expect(args).toEqual(expect.arrayContaining(["--no-playlist", "-x", "--audio-format", "mp3", "--ffmpeg-location", "/x/ffmpeg", "--js-runtimes", "node:/x/node", "-P", "/tmp/a"]));
  });

  it("caps MP4 at the chosen height, prefers H.264 + AAC and merges into MP4", () => {
    const args = ytDlpArgs(optionById("mp4-720")!, "jNQXAC9IVRw", "/tmp/a", tools);
    expect(args[args.indexOf("-S") + 1]).toBe("res:720,vcodec:h264,acodec:m4a");
    expect(args[args.indexOf("--merge-output-format") + 1]).toBe("mp4");
    expect(ytDlpArgs(optionById("mp4-best")!, "jNQXAC9IVRw", "/tmp/a", tools)).toContain("res,vcodec:h264,acodec:m4a");
  });

  it("keeps WebM streams in WebM and audio-only formats audio-only", () => {
    const webm = ytDlpArgs(optionById("webm")!, "jNQXAC9IVRw", "/tmp/a", tools);
    expect(webm[webm.indexOf("--merge-output-format") + 1]).toBe("webm");
    for (const f of ["m4a", "opus", "wav"]) expect(ytDlpArgs(optionById(f)!, "jNQXAC9IVRw", "/tmp/a", tools)).toEqual(expect.arrayContaining(["-x", f]));
  });

  it("adds a size cap when asked", () => {
    expect(ytDlpArgs(optionById("mp3")!, "jNQXAC9IVRw", "/tmp/a", tools, "400M")).toEqual(expect.arrayContaining(["--max-filesize", "400M"]));
    expect(ytDlpArgs(optionById("mp3")!, "jNQXAC9IVRw", "/tmp/a", tools)).not.toContain("--max-filesize");
  });
});

describe("helpers", () => {
  it("explains common failures in plain words", () => {
    expect(friendlyError("ERROR: Sign in to confirm you’re not a bot")).toMatch(/blocking downloads/);
    expect(friendlyError("ERROR: Private video")).toMatch(/private/);
    expect(friendlyError("ERROR: Video unavailable")).toMatch(/isn't available/);
    expect(friendlyError("ERROR: [youtube] xxxxxxxxxxx: This video is unavailable")).toMatch(/isn't available/);
    expect(friendlyError("something odd")).toMatch(/didn't work/);
  });

  it("makes a safe download header for any title", () => {
    const h = attachmentHeader('Rock "n" roll — 日本.mp3');
    expect(h).toContain(`filename="Rock 'n' roll _ __.mp3"`);
    expect(h).toContain("filename*=UTF-8''Rock%20%22n%22%20roll%20%E2%80%94%20%E6%97%A5%E6%9C%AC.mp3");
  });

  it("formats durations", () => {
    expect(formatDuration(19)).toBe("0:19");
    expect(formatDuration(212)).toBe("3:32");
    expect(formatDuration(3725)).toBe("1:02:05");
    expect(formatDuration(undefined)).toBe("");
  });
});

describe("cookiesText", () => {
  const file = "# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t1800000000\tSID\tabc\n#HttpOnly_.youtube.com\tTRUE\t/\tTRUE\t1800000000\t__Secure-3PSID\tdef";
  it("accepts a cookies.txt pasted as is or base64-encoded", () => {
    expect(cookiesText(file)).toBe(`${file}\n`);
    expect(cookiesText(Buffer.from(file).toString("base64"))).toBe(`${file}\n`);
    // Base64 split over several lines still works.
    expect(cookiesText(Buffer.from(file).toString("base64").replace(/(.{40})/g, "$1\n"))).toBe(`${file}\n`);
  });
  it("ignores empty values and anything that isn't YouTube cookies", () => {
    expect(cookiesText(undefined)).toBeNull();
    expect(cookiesText("  ")).toBeNull();
    expect(cookiesText("hello")).toBeNull();
    expect(cookiesText(".google.com\tTRUE\t/\tTRUE\t0\tSID\tx")).toBeNull();
  });
});

describe("trimming", () => {
  it.each([
    ["90", 90],
    ["1:30", 90],
    ["01:30", 90],
    ["1:02:05", 3725],
    ["0:07.5", 7.5],
    ["0:07,5", 7.5],
    ["  2:00 ", 120],
  ])("reads %s as %d seconds", (text, sec) => expect(parseTime(text)).toBe(sec));

  it("treats empty as not set and nonsense as invalid", () => {
    expect(parseTime("")).toBeUndefined();
    expect(parseTime(null)).toBeUndefined();
    for (const bad of ["1:75", "1:61:00", "abc", "-5", "1:", ":30", "1:2:3:4", "1m30s"]) expect(parseTime(bad)).toBeNaN();
  });

  it("turns Start / End into the part to keep", () => {
    expect(trimRange("", "")).toEqual({ ok: true });
    expect(trimRange("0:00", "")).toEqual({ ok: true });
    expect(trimRange("1:23", "2:05")).toEqual({ ok: true, trim: { start: 83, end: 125 } });
    expect(trimRange("", "0:30")).toEqual({ ok: true, trim: { start: 0, end: 30 } });
    expect(trimRange("1:00", "")).toEqual({ ok: true, trim: { start: 60 } });
    // An end at or past the video's end means "to the end".
    expect(trimRange("1:00", "10:00", 212)).toEqual({ ok: true, trim: { start: 60 } });
    expect(trimRange("0", "3:32", 212)).toEqual({ ok: true });
  });

  it("explains times that don't work", () => {
    expect(trimRange("abc", "")).toEqual({ ok: false, error: expect.stringMatching(/times like 1:30/) });
    expect(trimRange("2:00", "1:00")).toEqual({ ok: false, error: "The end has to be after the start." });
    expect(trimRange("1:00", "1:00")).toEqual({ ok: false, error: "The end has to be after the start." });
    expect(trimRange("4:00", "", 212)).toEqual({ ok: false, error: "The start is after the end of the video." });
  });

  it("names trimmed files without colons", () => {
    expect(clipSuffix()).toBe("");
    expect(clipSuffix({ start: 83, end: 125.5 })).toBe(" (1m23s-2m05s)");
    expect(clipSuffix({ start: 3725 })).toBe(" (1h02m05s-end)");
  });

  it("asks yt-dlp for only that part, cut exactly", () => {
    const video = ytDlpArgs(optionById("mp4-720")!, "jNQXAC9IVRw", "/tmp/a", tools, undefined, { start: 83, end: 125.5 });
    expect(video[video.indexOf("--download-sections") + 1]).toBe("*83-125.5");
    expect(video).toContain("--force-keyframes-at-cuts");
    expect(video[video.indexOf("-o") + 1]).toBe("%(title).150B (1m23s-2m05s).%(ext)s");
    const audio = ytDlpArgs(optionById("mp3")!, "jNQXAC9IVRw", "/tmp/a", tools, undefined, { start: 60 });
    expect(audio[audio.indexOf("--download-sections") + 1]).toBe("*60-inf");
    expect(audio).toContain("--force-keyframes-at-cuts");
    const whole = ytDlpArgs(optionById("mp3")!, "jNQXAC9IVRw", "/tmp/a", tools);
    expect(whole).not.toContain("--download-sections");
    expect(whole[whole.indexOf("-o") + 1]).toBe("%(title).150B.%(ext)s");
  });
});
