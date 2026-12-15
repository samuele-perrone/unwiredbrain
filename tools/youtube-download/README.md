# YouTube Download (Mac)

A small Unwired Brain tool: paste a YouTube link and download the video (MP4 at any size the video has, or WebM) or just the audio (MP3, M4A, Opus, WAV). It runs on your own Mac, in your browser, and only your Mac can reach it.

## Install and start

1. Install **Node.js 22.18 or newer** once, from https://nodejs.org (or `brew install node`).
2. Open **Unwired-Brain-YouTube-Download.dmg** and drag the **Unwired Brain YouTube Download** folder onto **Applications**. Then eject the disk image.
3. In Applications → Unwired Brain YouTube Download, double-click **YouTube Download.command**.
   - The first time, macOS may block it because it isn't from the App Store: right-click it → **Open** → **Open**. If there's no Open button, go to System Settings → Privacy & Security, scroll down and click **Open Anyway**.
4. Your browser opens **http://127.0.0.1:4545**. Leave the Terminal window open while you use it; close it (or press Ctrl+C) to stop.

From a copy of the whole Unwired Brain repo you can also run `npm run youtube`.

## Use it

Paste a link (normal, youtu.be, Shorts or Live) → **Get formats** → tap a format. The file is downloaded and converted first, then saves to your Downloads folder. Long videos can take a few minutes.

## Good to know

- **Nothing else to install.** On first use it fetches [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [ffmpeg](https://ffmpeg.org) from their official GitHub releases into a temp folder (a few seconds), and refreshes yt-dlp weekly. If you have them from Homebrew (`brew install yt-dlp ffmpeg`), it uses those instead; run `brew upgrade yt-dlp` now and then.
- **If YouTube starts refusing**, wait a while and try again. YouTube changes often and yt-dlp catches up within days.
- Only download videos you have the right to: your own, or ones the owner allows.
