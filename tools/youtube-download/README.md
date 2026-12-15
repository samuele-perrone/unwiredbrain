# YouTube Download (Mac)

A small Unwired Brain tool: paste a YouTube link and download the video (MP4 at any size the video has, or WebM) or just the audio (MP3, M4A, Opus, WAV), whole or just the part between a start and end time. It runs on your own Mac, in your browser, and only your Mac can reach it.

## Install and start

1. Install **Node.js 22.18 or newer** once, from https://nodejs.org (or `brew install node`). If it's missing, the app tells you and offers the download page.
2. Open **Unwired-Brain-YouTube-Download.dmg** and drag **Unwired Brain YouTube Download** onto **Applications**. Then eject the disk image.
3. Open **Unwired Brain YouTube Download** from Applications (or Launchpad / Spotlight). Your browser opens the tool at **http://127.0.0.1:4545**. The app is signed with Unwired Brain's Apple Developer ID and notarized by Apple, so it opens straight away (macOS may just ask "Are you sure you want to open it?" the first time).
4. When you're done, click **Quit** at the bottom of the page, or just close the tab: the app closes itself a few minutes later. It has no Dock icon or window of its own; opening it again brings the page back.

From a copy of the whole Unwired Brain repo you can also run `npm run youtube` (stays running until you press Ctrl+C). Log file: `~/Library/Logs/Unwired Brain YouTube Download.log`.

## Use it

Paste a link (normal, youtu.be, Shorts or Live) → **Get formats** → tap a format. To keep only part of it, fill in **Start** and/or **End** under **Trim** first (like `1:30`, `1:02:05` or just seconds, `90`); leave both empty for the whole video. The cut is exact, and the file name says which part it is, e.g. `… (1m23s-2m05s).mp3`. The file is downloaded and converted first, then saves to your Downloads folder. Long videos can take a few minutes.

## Good to know

- **Nothing else to install.** On first use it fetches [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [ffmpeg](https://ffmpeg.org) from their official GitHub releases into a temp folder (a few seconds), and refreshes yt-dlp weekly. If you have them from Homebrew (`brew install yt-dlp ffmpeg`), it uses those instead; run `brew upgrade yt-dlp` now and then.
- **If YouTube starts refusing**, wait a while and try again. YouTube changes often and yt-dlp catches up within days.
- Only download videos you have the right to: your own, or ones the owner allows.
