<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/unwired-brain-mark-white.svg">
    <img src="public/brand/unwired-brain-mark-black.svg" alt="Unwired Brain logo: a brain split down the middle, wired to a plug" width="140">
  </picture>
</p>

# Unwired Brain

A news site with a social-media feel. **What it is (direction set 2026-12-15):** unwiredbrain.com opens on the most recent news from reputable publishers across every topic, as a feed of cards. Readers filter by topic, search, open stories on the publisher's site (new tab), like / dislike / star them (**only stars** shape their **For you** feed, and only from the next news fetch; likes/dislikes are reactions that never move or hide stories), and see a **Most read** leaderboard. Signing in (Google only, for now) keeps likes and stars on every device and lets readers pick their topics (filtering only: no extra fetching per reader). Comments: not yet (decided 2026-12-15). Sam's own takes still appear in the feed, highlighted.

**The studio behind it (direction set 2026-12-06):** every 6 hours the studio fetches the latest news from every kind of category (UK, politics, world, business, tech, apps, science, health, sport, film & TV, music), without duplicates. Sam picks one story or selects several, writes his opinion on each and posts it to **unwiredbrain.com**. After each post, the studio gives one-tap buttons to share it on Unwired Brain's X, Facebook and Instagram. Sharing is done by hand, not automatically. Each post credits the original source.

- **Product blueprint (plan + mock screens):** https://claude.ai/artifact/UQbGh2oadchk8RuXopF5Dv
- **Promote, then monetise plan (2026-12-15):** https://claude.ai/artifact/T6rifMRVnya2ScFeGd98hF (launch checklist, growth channels, revenue streams and gates)
- **Channels:** X [@UnwiredBrain](https://x.com/UnwiredBrain) · YouTube [@unwired_brain](https://www.youtube.com/@unwired_brain) · Facebook [unwiredbrain](https://www.facebook.com/unwiredbrain.profile) · Instagram [@unwiredbrain](https://www.instagram.com/unwiredbrain)
- **Tagline / bios (set 2026-12-03):** "The news that matters, plus one honest take." Same message on X, Instagram (link in the Links field) and Facebook (100-char Intro). Profile picture: switching to the brain mark (`public/brand/unwired-brain-avatar-black.png`); previously the filled piano logo (`design/1x/Logo black.png`).
- **X developer app:** created 2026-12-03 in the X Developer Console (OAuth 2.0 only, Read and write, Web app; website URL = YouTube channel)
- **Logo (2026-12-04):** the "unwired brain" mark (brain split down the middle, right half wired to a plug), chosen from `~/Downloads/Monochrome Brainwave Logo Concepts.png` (right-hand concept) and redrawn as clean vector strokes in `src/lib/brand-mark-svg.ts`. Exports in `public/brand/`: `unwired-brain-avatar-black.png` / `-white.png` (2048px social avatars, mark padded for circle crops) and `unwired-brain-mark-black` / `-white` (transparent, PNG + SVG). Regenerate with `node scripts/brand-assets.mts` (also rewrites `src/app/icon.svg`).
- **Brand assets:** `design/` (older piano-circuit logo, robin logo, Chillax / Bevellier / Bespoke Stencil / Pencerio fonts)

> **Keep this file current.** Every session that changes something relevant (features, setup, env vars, decisions, gotchas) updates this README, especially **Status** and **Changelog**. It is the hand-off document for the next session.

---

## Status (2026-12-15)

**Live: https://unwiredbrain.com** (studio: https://unwiredbrain.com/studio, password-protected; also https://unwired-brain.vercel.app). Vercel project `unwired-brain`, team `samueleperrone-9210s-projects`, Neon DB `unwired-brain-db` (London, free).

| Area | State |
|---|---|
| **Public news feed** (home `/`, 2026-12-15): every story from the last 4 days (or the newest 400 when quiet), each once (best free outlet's version, topic = the one most outlets use, "N outlets covering"), plus Sam's live takes (last week, at least 3) as highlighted "Take" cards. Tabs **For you** (ranked per reader) / **Latest** (newest first) / **Starred** (`/starred`); topic chips (`?topic=`); search (`?q=`, every word must match, through all topics); "Show more" (`?n=`). News opens the publisher in a new tab. Social-style cards (outlet badge, time, topic, headline, summary, image, like / dislike / star / share). Desktop: left nav + topics, right **Most read** board; phones/tablets: tabs, chips, swipeable Most read row. `src/app/page.tsx`, `src/lib/feed.ts`, `src/lib/news.ts`, `src/components/feed/` | ✅ live on unwiredbrain.com since 2026-12-15 |
| **For you ranking** (`src/lib/recommend.ts`, rule set by Sam 2026-12-15): **only stars count, and only stars made before the last news fetch** (`starred_at` ≤ `lastIngestAt`), so the feed never reorders while someone reads; it changes when new news arrives (every 6h). Score = freshness (18h decay) + similarity to starred headlines + starred topics/outlets + coverage; stories sharing 2+ key words with a starred one get a lift and "Related to a story you starred". **Likes and dislikes are only reactions** (pressed state + like count): they never hide, move or rank stories. Read counts don't affect For you either (they only feed Most read) | ✅ unit + e2e tested |
| ~~First-visit swipe deck~~ removed 2026-12-15 (Sam: keep swiping for a future iOS/Android app; code in git history, commit 46b0e4f). Was: ("New here? Swipe through the top stories"): 10 cards (most-covered story per topic first), drag left/right (pointer events, works with touch), or ✕ / ★ / ♥ buttons, or ← → keys; saved as dislike / star / like (only ★ will shape the feed, from the next fetch); Skip or "Show my feed" sets cookie `ub_onboarded` | ✅ |
| **Likes / dislikes / stars** without an account: saved under a random device id (cookie `ub_anon`, set on first tap); moved to the account on sign-in. Snapshot of the story saved with it, so stars survive after old news is pruned. Like counts on cards | ✅ |
| **Most read leaderboard**: views (card ≥50% on screen for 1s) and opens of the original article, sent with `sendBeacon` to `/api/events`; counted once per reader per item per day via a salted hash (no cookie); last 24h ("Most read today"), else 7 days, else "Most talked about" (coverage). Kept 14 days (pruned by the ingest job) | ✅ |
| **Reader accounts: Sign in with Google** (own OpenID Connect code flow + PKCE, no auth library: `src/lib/google.ts`, `/api/auth/google`, `/api/auth/google/callback`): signed 90-day cookie `ub_user` (separate from the studio's); `/account`: avatar, **Your topics** (feed shows only ticked topics; search still covers all), Sign out, Delete account (type "delete"). Tables `ub_users`, `ub_reactions`, `ub_events` in Neon (auto-created; `src/lib/social.ts`), JSON file locally. Hidden until `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` are set; Playwright uses a test sign-in (`/api/auth/test`, only with `UB_TEST_LOGIN=1`, never on Vercel) | ✅ live 2026-12-15 |
| **Studio → Insights** (`/studio/insights`, 2026-12-15): readers with accounts (new 7/30 days), weekly-roundup and partner-offer opt-ins, article opens / cards seen / searches (30 days), stars/likes/dislikes, devices without an account; opens-per-day chart (+ table); **interests by topic** (opens, seen, signed-in readers who liked/starred it, how many accept partner offers = sponsor segments); **outlets you send readers to**; **top searches**; setup status (Google sign-in, GA4, AdSense, Substack). **Download leads (CSV)** (`/studio/insights/leads.csv`: email, name, signed up, opt-in times, top 3 topics; formula-safe). Events now store topic + outlet; searches logged (`after()`, once per reader/term/day); kept 90 days. `src/lib/insights.ts` (pure), `audience()`, `eventRows()`, `leads()` in `social.ts` | ✅ |
| **Email opt-ins (leads)**: Your account → **Emails**: "The weekly roundup" and "Offers from our partners", two separate unticked boxes, opt-in time stored (`ub_users.roundup_at`, `partners_at`), untick to withdraw; one-time "The weekly roundup" card in the feed sidebar for signed-in readers (cookie `ub_emails_asked` after answering). Sending is still manual (Substack import of the CSV) | ✅ |
| **Google Analytics 4** (dormant until `NEXT_PUBLIC_GA_ID=G-…`): loaded only after the visitor accepts the cookie banner (banner now appears when ads **or** GA are on; Consent Mode v2 defaults stay denied); events `like`, `dislike`, `star`, `unstar`, `read_article` (with `link_domain`); page views via GA enhanced measurement; public pages only (never the studio). `src/components/GoogleAnalytics.tsx`, `src/lib/track.ts` | ✅ live 2026-12-15 (`G-8Y6HXMG5H3`) |
| **Safe to monetise** (2026-12-15, `src/lib/rights.ts`): public pages and share cards show only what publishers syndicate in their feeds (headline, outlet, time, teaser cut to ~200 characters, link to the full story). **Publishers' photos are not shown publicly** (feed cards become text cards; takes and share cards use the branded tile) unless `UB_PUBLISHER_IMAGES=1` (only with licences/permission); the studio still shows them. `OPTED_OUT` list for outlets that ask not to be listed. **/publishers** page ("For publishers": what we show, what we don't, opt-out within 2 working days, partnership), in the footer and sitemap | ✅ |
| **Card pictures** (2026-12-15): in order, (1) a **real, freely licensed picture of the story's subject** from Wikipedia/Wikimedia Commons (people's portraits, team/company logos…): named subjects found in the headline (`entityCandidates`, brand aliases like Apple → Apple Inc.), exact article titles only, free licences only (`freeLicense`: public domain, CC0, CC BY, CC BY-SA), wrong senses rejected by the article's description (`plausibleSubject`: no birds/plants, sport stories need a sport subject), no flags; logos shown whole (`fit: contain`), portraits cropped from the top; credited "Photo/Logo: author, licence, via Wikimedia Commons" (`src/lib/wikimedia.ts`). (2) A Creative Commons photo from **Openverse** (no key, 1,000 searches/day) only when its title mentions every key word of the headline (`src/lib/openverse.ts`). (3) Otherwise **our topic artwork** (`TopicArt.tsx`). Never a photo for sensitive stories (deaths, crime, war, disasters, children, courts). Looked up by the ingest job (`addPhotos`, 150 a run, `story.photo`, `null` = artwork). Pexels was dropped (new API keys paused) | ✅ live |
| Comments on articles | ❌ decided 2026-12-15: not yet (Disqus rejected for now: ads + third-party cookies; built-in comments is the likely route later) |
| **News list** (studio home, "Latest news"): publishers' own RSS/Atom/RDF feeds, **70 feeds in 11 categories** (UK, Politics, World, Business & markets, AI & tech, Apps & devices, Science & environment, Health, Sport, Film & TV, Music). Fetched **every 6 hours** (Vercel Schedule `0 */6 * * *`, Europe/London) or with "Fetch latest". 40 stories, alternating categories, max 2 per outlet, newest 36 hours first; category chips (`?topic=`) show up to 30 of one category (max 4 per outlet) | ✅ real ingest 2026-12-06: 677 stories in ~5s, list built in ~50ms, 39/40 with images |
| **YouTube download tool (Mac)**: standalone, not on the website (removed from the studio 2026-12-15, since YouTube blocks Vercel's servers). Trim to a Start / End time since v1.3.0. See **Tools** below | ✅ real downloads (and trimmed clips) tested (MP3/MP4/WebM/M4A), app installed from the DMG and tested (download, reopen, Quit, idle auto-quit); signed + notarized |
| **Pick and write**: tap Write on a story, or tick Select on several and "Write all N" → the story pages open one after another (`?queue=slug,slug`, "Skip to next"). The editor only posts to unwiredbrain.com (opinion, Clean with AI, optional headline/context, now or scheduled) | ✅ |
| **Newsletter (Substack)**: "Get my takes by email" box on the home page (sidebar) and under every take, plus a footer link, all opening the Substack subscribe page (Substack handles confirmation/unsubscribe). Studio → **Newsletter** tab assembles the last 7 days of takes into an issue (title + rich text with links + plain text): Copy issue → open a new Substack post → paste → send. Hidden until `NEXT_PUBLIC_SUBSTACK_URL` is set (`src/lib/newsletter.ts`) | ✅ built; waiting for the Substack publication |
| **Share by hand after posting**: posting opens the post's share page (`/studio/posted/<slug>#share`): **X** opens X's compose screen with the opinion + take link; **Facebook** opens Facebook's share dialog for the take (text copied to paste); **Instagram** shares the square card through the phone's share sheet (caption copied) or saves it on desktop. Each shows the Unwired Brain account link and "Mark as shared" (`recordShare`). Then "Next story" when writing several | ✅ (the old automatic Facebook/Instagram posting via the Meta API is no longer in the UI; code kept in `src/lib/meta.ts` + Settings) |
| **UK first** (2026-12-05): UK feeds (BBC UK, Sky News UK, Guardian UK news + UK business) mark stories `uk`; headlines about the UK (places, Parliament, parties, NHS, Bank of England, BBC…) count too. UK stories rank as if 6 more outlets covered them (`UK_BOOST` in `ingest.ts`), so only the biggest world stories beat them; UK outlets win ties between equally reliable versions. Also added City A.M., Sky business, The Register, TechRadar, Guardian music; streaming "how to watch" guides are dropped | ✅ real ingest: 13 of 24 tonight were UK stories |
| No duplicate news: each story once (same story from several outlets, or one already handled in the last 3 days), one per subject (e.g. Jensen Huang, Strait of Hormuz), shown from the most reliable outlet readable without signing up (`src/lib/sources.ts` tiers; paywalled NYT / Wired / MIT Tech Review / New Scientist / MarketWatch only when nobody else has it) | ✅ tested on live data (1,334 stories). Headline-word matching, so very differently worded write-ups can still both appear (e.g. two bitcoin-crash stories) |
| Logo: brain mark on the site header, studio, login, fallback tiles, favicon, iPhone icon, OG image and share cards; social avatar PNGs in `public/brand/` | ✅ (avatars still to upload to X / Instagram / Facebook) |
| Media: article images on cards, story page, website, Posted; branded fallback tile | ✅ |
| Share cards: auto Open Graph image per website post (X/link previews) + `/api/card/<id>` square 1080 (Instagram) / `?format=wide` | ✅ |
| Skip / Comment on a story | ✅ |
| Add any article by link (fetches title, source, text) | ✅ tested with Yahoo Finance |
| Paste the original article link on any story (refreshes text + image) | ✅ |
| Clean with AI: grammar diff, second opinion, flags, supporting facts | ✅ working on the **free** AI Gateway tier with `deepseek/deepseek-v4-flash` (tested on the bitcoin example) |
| Draft X post + website post from the comment | ✅ code done; same key needed |
| Post to X, free ("Open in X app": X's compose screen with text prefilled, then "Yes, I posted it" records it) | ✅ default |
| Post to X via API (OAuth 2.0 PKCE, quote or link) | ✅ connected as @unwiredbrain, but **X API now needs paid credits** ("credits depleted"). Sam doesn't want to pay, so it's optional |
| Post on website first, then share the website post on X ("Link to: my website post") | ✅ needs the site online to be useful |
| A failure on X never blocks the website post | ✅ |
| Delete posts (Posted → Delete, inline confirm). Website posts vanish from the site; for X only the record goes (the post stays on X). Matching voice example removed too | ✅ |
| Light / dark / system theme switch (studio header + public site), saved per device in localStorage `ub-theme`, applied by an inline head script before paint (`themeScript` in `ThemeToggle.tsx`); CSS tokens respond to `data-theme` and `prefers-color-scheme` | ✅ |
| Edit website posts (Posted → Edit: headline, comment, context; voice example updated; "updated" date shown on the site). X posts can't be edited (X limitation) | ✅ |
| Schedule posts: editor "When: Now / Schedule" (datetime-local, browser timezone). Website post has `publishAt` and stays hidden until then (`isLive()` in `src/lib/posts.ts`); no job needed. X (free path) can't post itself: an `xShare` waits under "Ready to share on X" in Posted (banner on Tonight) once live → Share on X → Done (`markShared`). Direct X API posting can't be scheduled yet. Edit page: reschedule or Publish now. Times displayed in Europe/London | ✅ |
| Readable URLs: public posts `/takes/<slug>` (slug fixed at publish, `uniquePostSlug`), old `/p/<id>` → 308 redirect (`src/app/p/[id]/route.ts`); studio `/studio/story/<title>-<4 id chars>`, `/studio/posted/<slug>` (`src/lib/slug.ts`) | ✅ |
| Analytics: Vercel Web Analytics (`@vercel/analytics`, cookieless, no consent banner). `/studio` and `/login` excluded via `beforeSend` (`SiteAnalytics.tsx`). Must be enabled once in Vercel → project → Analytics | ✅ enabled 2026-12-03 |
| AdSense-ready (dormant until `NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-…` is set): `/privacy` policy page, `/ads.txt` (404 until set), cookie banner with Google Consent Mode v2 (defaults denied, choice in localStorage `ub-consent`, "Cookie settings" in footer), AdSense script + `google-adsense-account` meta only on public pages (`SiteFooter.tsx`, `src/lib/ads.ts`). Optional `NEXT_PUBLIC_CONTACT_EMAIL` shows on the privacy page | ✅ |
| Share menu on every take (home list, post page, studio Posted + edit page): phones use the system share sheet (Instagram, WhatsApp…); desktop menu with X, Facebook, LinkedIn, WhatsApp, Threads, Bluesky, Reddit, Email, Copy link. Links point to `/takes/<slug>` so the share card shows (`ShareMenu.tsx`) | ✅ |
| Facebook + Instagram: "Share to your accounts" panel per published post (Posted → Share to accounts): Facebook Page post with link (free Graph API), Instagram feed post with the square JPEG card + caption, X via "Open in X"; shows what's already shared. Settings → Connect Facebook & Instagram (`src/lib/meta.ts`, `/api/meta/*`) | ✅ code; **needs Meta app keys** |
| Tests: Vitest unit tests (`tests/unit`, `npm test`) + Playwright on iPhone 17 Pro, iPad mini, desktop Safari, desktop Chrome with axe WCAG 2.2 AA and no-sideways-scroll checks (`tests/e2e`, `npm run test:e2e`, fixture `tests/fixtures/db.json`). GitHub Actions CI (`.github/workflows/ci.yml`) | ✅ 126 unit + 134 e2e passing (18 skipped by design) |
| Accessibility: WCAG 2.2 AA colours in both themes, skip link, labelled controls, landmarks | ✅ automated axe checks pass |
| SEO: topic landing pages `/topics/<id>` (2026-12-15), search results noindex, `sitemap.xml` (home, 11 topics, takes, publishers, privacy), `robots.txt` (studio hidden), RSS `/feed.xml`, canonical URLs, Open Graph/Twitter cards, `OpinionNewsArticle` + Organization JSON-LD, default share image | ✅ live |
| Double-tap guard: an identical website post for the same story within 2 minutes is reused, not duplicated | ✅ |
| Post to website (public home `/` and post page `/p/[id]`) | ✅ |
| Voice examples saved on every post (for later auto-drafting) | ✅ stored, used as few-shot examples in drafts |
| Phone-first studio, bottom tab bar, installable (apple web app meta) | ✅ basic; no manifest / service worker yet |
| Studio login | ✅ `STUDIO_PASSWORD` + signed 30-day cookie (`AUTH_SECRET`). `src/proxy.ts` guards `/studio` + `/api/x`; every studio server action also calls `requireStudio()` (actions can be POSTed to any path). Locally open if no password |
| Storage | Neon Postgres when `DATABASE_URL` is set (tables `ub_stories`, `ub_posts`, `ub_kv`, JSONB rows, auto-created); otherwise `.data/db.json` |
| Hourly news ingest | ✅ Vercel Schedule `ingest-news` (`0 * * * *`, Europe/London) → private function `api/ingest` (`schedule/v1beta` trigger, `handleSchedule`) |
| Instagram / Facebook / Threads / YouTube | ❌ next |
| Autopilot stages | ❌ later |

## Tools

Extra tools that live in this repo but aren't part of the website. Each one is published as its own GitHub release (tags `<tool>-vX.Y.Z`, separate from the site's `vX.Y.Z` releases): **https://github.com/samuele-perrone/unwiredbrain/releases**

| Tool | What it does | Get it |
|---|---|---|
| **YouTube Download (Mac)**, `tools/youtube-download/` | Paste a YouTube link → download MP4 (best or 4K/1440p/1080p/720p/480p/360p, only the sizes the video has), WebM, or audio only as MP3 / M4A / Opus / WAV; optional **Start / End** times keep just part of it (exact cuts). A single Mac app (no window or Dock icon of its own) that opens the tool in the browser at http://127.0.0.1:4545 (only that Mac can reach it). Needs Node 22.18+ only (the app offers the download if missing); fetches yt-dlp + ffmpeg from their GitHub releases on first use (or uses Homebrew's) and refreshes yt-dlp weekly | Release `youtube-download-v1.3.0`: download the **.dmg**, drag **Unwired Brain YouTube Download.app** to Applications, open it. Signed with Sam's Developer ID (team 7RYYQ8M5X5) and notarized by Apple, so no Gatekeeper warning. The page has a Quit button; closing the tab quits it after ~3 minutes. From the repo: `npm run youtube`. Instructions: `tools/youtube-download/README.md` |

**Releasing a new version of a tool:** Bump `VERSION` in `scripts/package-youtube-tool.mts`, then `npm run package:youtube` builds `dist/Unwired-Brain-YouTube-Download.dmg` on a Mac: the `.app` bundle (launcher `tools/youtube-download/launcher.sh` finds Node and starts the server in the background with `UB_APP=1`; brain-mark icon with a red download badge; compiled universal launcher `tools/youtube-download/launcher.c` that runs `launcher.sh`; signed with the keychain's **Developer ID Application** certificate + hardened runtime, then **notarized and stapled** (app and DMG) using the notarytool keychain profile **`youtube-download`**, created once per Mac with `xcrun notarytool store-credentials "youtube-download" --apple-id <Apple ID> --team-id 7RYYQ8M5X5` and an app-specific password from account.apple.com; without them it falls back to signed-only or ad-hoc, and says so; shared `src/lib` files copied in) + an Applications shortcut. Notarizing takes a few minutes. Then `gh release create youtube-download-vX.Y.Z dist/Unwired-Brain-YouTube-Download.dmg --latest=false --title "YouTube Download for Mac vX.Y.Z" --notes "…"`.

## To do

Tick items off (`[x]`) as they're done; add new ones at the bottom of the right group.

### Sam (accounts, dashboards, decisions)

- [x] **Google Analytics 4** (done 2026-12-15: `G-8Y6HXMG5H3` in Vercel production; a Tag Manager container `GTM-N3CBNZZ2` also exists but isn't used, since it would load before consent): analytics.google.com → create a GA4 property "Unwired Brain" (UK, GBP) → Web data stream for `https://unwiredbrain.com` (keep Enhanced measurement on) → copy the Measurement ID (`G-…`) → Vercel env `NEXT_PUBLIC_GA_ID` (Production) or send it to Claude → redeploy. The cookie banner then appears; GA loads only for visitors who accept.
- [ ] **Decide how to monetise the audience** (open, 2026-12-15): weekly roundup sponsorship, partner offers to opted-in readers, affiliate links, publisher referral deals, sponsor enquiry page. First: promote the site to grow readers (see Build list).
- [x] **Google sign-in for readers** (done 2026-12-15: client in Google Cloud, `GOOGLE_CLIENT_ID`/`SECRET` in Vercel production; local dev needs them in `.env.local` too) (needed before accounts show on the site). 1) console.cloud.google.com → create a project "Unwired Brain" (or reuse one). 2) **Google Auth Platform → Branding**: app name Unwired Brain, support email, logo optional, app domain `unwiredbrain.com`, privacy policy `https://unwiredbrain.com/privacy`, authorised domain `unwiredbrain.com`. **Audience**: External, then **Publish app** (scopes are only `openid email profile`, so no Google review). 3) **Clients → Create client** → Web application, name "unwiredbrain.com"; Authorised redirect URIs: `https://unwiredbrain.com/api/auth/google/callback` and `http://127.0.0.1:3000/api/auth/google/callback` (local). 4) Copy the Client ID and Client secret → Vercel → Settings → Environment Variables (Production): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (and in `.env.local` for local), or send them to Claude. 5) Redeploy. The "Sign in" button then appears in the header.

- [ ] **Reclaim `facebook.com/unwiredbrain`** for the Unwired Brain Page (released by mistake on 2026-12-04; Facebook keeps freed usernames in a waiting period; nobody else has it). "Report a problem" sent to Facebook on 2026-12-06. Retry every day or two until ~2026-12-18; if still blocked, try Meta Verified support chat; then point the site's Facebook icon back to it (`src/lib/site.ts`, `src/components/SocialLinks.tsx`).
- [ ] **Upload the new brain-mark avatar** (`public/brand/unwired-brain-avatar-black.png`) to X, Instagram and Facebook (and YouTube when it's back).
- [ ] ~~Connect Facebook & Instagram~~ Not needed for now (2026-12-06: sharing is manual). Only if automatic posting comes back: connect from Studio → Settings while acting as your **personal profile** (not switched into the Page), ticking only the Unwired Brain Page. Unwired Brain on Facebook is a (new-style) Page.
- [ ] **Google AdSense** (decided 2026-12-06: monetise with AdSense first; no tip button). Steps: 1) apply at adsense.google.com with `unwiredbrain.com` (Google may want more posts first). 2) Copy the publisher ID (`ca-pub-…`, AdSense → Account → Account information) and send it to Claude, or add `NEXT_PUBLIC_ADSENSE_CLIENT` in Vercel → Settings → Environment Variables (Production). 3) Redeploy (the value is baked in at build time). That switches on the verification tag, `ads.txt`, the consent banner and the AdSense script on public pages only. 4) In AdSense: Sites → verify unwiredbrain.com; Privacy & messaging → turn on the European regulations message (Google-certified consent for UK/EEA); Ads → turn on Auto ads. Approval can take days to weeks.
- [ ] **Newsletter on Substack** (decided 2026-12-06, built and waiting): create the Unwired Brain publication on substack.com (the handle `@unwiredbrain` exists, but it has no publication yet) → send Claude its address (e.g. `https://unwiredbrain.substack.com`) or set `NEXT_PUBLIC_SUBSTACK_URL` in Vercel (Production) and redeploy. Then the signup box shows on the site. Each week: Studio → Newsletter → Copy issue → paste into a new Substack post → send.
- [ ] **Affiliate links** (right after the newsletter): Amazon Associates UK and/or Skimlinks on tech, apps and music posts.
- [ ] **Contact email** for the privacy page (`NEXT_PUBLIC_CONTACT_EMAIL`), or keep "contact us on X / Instagram / Facebook".
- [x] **Pushed to GitHub**: github.com/samuele-perrone/unwiredbrain (remote uses SSH, `git@github.com:samuele-perrone/unwiredbrain.git`, because GitHub doesn't accept passwords over HTTPS). Local folder renamed to `~/Sites/unwiredbrain` (2026-12-04).
- [ ] Optional: connect the GitHub repo in Vercel for automatic deploys on push.
- [ ] ~~Meta developer app~~ Not needed while sharing is manual (2026-12-06). For later automatic posting: see [Connecting Facebook and Instagram](#connecting-facebook-and-instagram).
- [ ] Decide: English only, or Italian too?
- [ ] Try the new flow on the phone: pick → write → post → share on X / Facebook / Instagram, and say which categories to add or drop.
- [ ] Decide: should autopilot ever post insults as written, or always hold them?

### Build (Claude)

- [x] **Deployed the new news feed** to unwiredbrain.com (2026-12-15).
- [ ] **Promotion plan** for the new feed (Sam wants to promote it first): share-to-X of top stories, SEO (story landing pages?), Reddit/communities, the newsletter, a referral nudge.
- [ ] Leads, later (when Sam picks): partner/affiliate link click tracking per topic; "Advertise with us" enquiry form saved to Insights; sending the weekly roundup (from Substack, or own email via Resend).
- [ ] Swipe deck → future iOS/Android app (removed from the web 2026-12-15).
- [ ] **Comments** on stories (later; built-in, signed-in readers only, report + delete; Disqus rejected for now).
- [ ] More reputable sources per topic now that the feed is public (e.g. Reuters / AP have no public RSS; consider The Conversation, ProPublica, Nature News, The Athletic-free sources) and possibly new topics (e.g. Gaming, Food, Travel).
- [ ] Optional: "Hide this topic" on a card, and a weekly "Your stars" email once the newsletter is live.

- [ ] **Threads posting** (Meta Threads API); Facebook + Instagram are built.
- [ ] Test Facebook + Instagram posting end to end once the Meta app exists.
- [ ] **AI drafts → autopilot**: track how much Sam edits each draft; per-topic/per-platform autopilot with a 15-minute cancel window; weekly summary.
- [ ] **YouTube**: weekly video/Short from the week's best takes (no API for community posts). YouTube link is hidden from the header for now.
- [x] Released the YouTube tool **v1.3.0** (trim Start / End), 2026-12-15.
- [ ] Share cards: option to leave out the publisher's photo.
- [ ] Find the publisher's own X post automatically (needs paid X search) instead of pasting it.
- [ ] PWA manifest + offline drafts + push notification when new news is in.
- [ ] Separate local and production databases (today `.env.local` points at the production Neon DB).
- [x] ~~Image hosting~~ Publisher photos are off on public pages since 2026-12-15 (safe to monetise). If they come back, only with licences (e.g. publisher partnerships) via `UB_PUBLISHER_IMAGES=1`.

### Done recently

- [x] Live on unwiredbrain.com (Vercel + Neon, studio login, news every 6 hours).
- [x] X posting (free "Open in X app" + optional paid API), website-first sharing, share cards.
- [x] Edit / delete / schedule posts; readable `/takes/<slug>` URLs.
- [x] 43 news sources across 6 topics; images everywhere; light/dark theme; favicon.
- [x] Facebook/Instagram share panel (awaiting Meta app), tests on iPhone 17 Pro / iPad mini + CI, WCAG AA, SEO.
- [x] Vercel Web Analytics; AdSense-ready privacy policy, ads.txt and consent banner (dormant).

---

## Run it

```bash
npm install
cp .env.example .env.local   # fill in keys
npm run dev                  # http://127.0.0.1:3000 (use 127.0.0.1, not localhost; X login depends on it)
```

- Studio (private): http://127.0.0.1:3000/studio
- Public site: http://127.0.0.1:3000/
- Check: `npx tsc --noEmit && npm run lint`

### Environment variables (`.env.local`)

| Var | Purpose |
|---|---|
| `APP_URL` | Base URL; must match the X callback. Local `http://127.0.0.1:3000`, production `https://unwiredbrain.com` |
| `AI_GATEWAY_API_KEY` | Vercel AI Gateway key. Turns on Clean with AI and drafts |
| `UB_MODEL` | Optional model override. Default `deepseek/deepseek-v4-flash` (free tier). Claude needs paid gateway credit |
| `X_CLIENT_ID`, `X_CLIENT_SECRET` | X app OAuth 2.0 credentials |
| `STUDIO_PASSWORD` | Studio login. Required online (studio returns 503 without it); optional locally |
| `AUTH_SECRET` | Signs the session cookie. Generated and set in Vercel production |
| `NEXT_PUBLIC_GA_ID` | Google Analytics 4 measurement ID (`G-…`). Unset = GA off, no cookie banner (unless AdSense is on) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth client (Web application) for reader sign-in; redirect `<APP_URL>/api/auth/google/callback`. Unset = sign-in hidden |
| `UB_SOCIAL_FILE`, `UB_TEST_LOGIN` | Tests only: readers' data file (instead of Neon) and the test sign-in route |
| `DATABASE_URL` | Neon Postgres (set by the Vercel Marketplace integration). Unset = local JSON file |
| `META_APP_ID`, `META_APP_SECRET` | Meta developer app for Facebook Page + Instagram posting. Optional `META_CONFIG_ID` (Facebook Login for Business configuration, used instead of the scope list) and `META_GRAPH_VERSION` (default v27.0) |
| `UB_DATA_FILE` | Tests only: JSON fixture to use instead of the database |

### Deploying (Vercel)

- Project linked in `.vercel/` (`vercel link --project unwired-brain`). Deploy: `npx vercel@latest deploy --prod`.
- Database: Neon via Marketplace, `vercel install neon --name unwired-brain-db --billing-plan free_v3 --meta region=lhr1 --meta auth=false` (terms must be accepted once in the dashboard).
- Production env vars: `AI_GATEWAY_API_KEY`, `X_CLIENT_ID`, `X_CLIENT_SECRET`, `AUTH_SECRET`, `STUDIO_PASSWORD` (set by Sam in the dashboard), `APP_URL` (= production URL), `DATABASE_URL` (Neon).
- X Developer Console must list **both** callback URIs: `http://127.0.0.1:3000/api/x/callback` and `https://unwired-brain.vercel.app/api/x/callback`.
- **Local dev and production share the same Neon database** (`DATABASE_URL` is in `.env.local`). Remove it from `.env.local` to go back to the local JSON file.
- Build gotcha: database reads call `connection()` first (`atRequestTime()` in `store.ts`); without it `next build` tries to prerender `/` and fails with `HANGING_PROMISE_REJECTION`.
- Copy local data into Neon: `set -a; . ./.env.local; set +a; npx tsx --conditions react-server scripts/migrate-to-neon.mts`.
- **Custom domain** `unwiredbrain.com` (+ `www` → 308 redirect) attached to `unwired-brain` on 2026-12-03 (moved from an old Astro project `unwiredbrain`, which was then deleted). DNS at Squarespace Domains (ex-Google Domains, nameservers `ns-cloud-b*.googledomains.com`): `@` A → `216.150.1.1` + `216.150.16.1` (Squarespace's form may reject these; `76.76.21.21` is Vercel's alternative); `www` CNAME → `23f2f58de3e544de.vercel-dns-016.com.`; old Google Sites A/AAAA records removed; Mailgun MX/SPF, Resend, DKIM/DMARC records kept. SSL issued by Vercel. `APP_URL=https://unwiredbrain.com` in production (2026-12-03). X console has both callbacks registered (127.0.0.1 and `https://unwiredbrain.com/api/x/callback`, added 2026-12-03). Use the studio on unwiredbrain.com (X login cookies are per host). After the switch, Virgin Media's DNS (194.168.4.100) kept the old Google Sites address for ~4h (TTL); Sam's Mac now uses 1.1.1.1 / 8.8.8.8 (`networksetup -setdnsservers Wi-Fi Empty` to revert).
- Schedules: `npx vercel@latest schedules list` / `invoke ingest-news` / `executions list ingest-news`.

### Connecting X

1. Go to https://developer.x.com and sign in with the **@unwiredbrain** account (or whichever account should own the app).
2. Create a Project and an App. Posting needs write access. The free tier allows a small monthly post quota (check the current limits in the portal); a paid tier raises it.
3. App settings → **User authentication settings** → Set up:
   - App permissions: **Read and write**
   - Type of app: **Web App, Automated App or Bot** (confidential client)
   - Callback URI: `http://127.0.0.1:3000/api/x/callback` (add the production URL later)
   - Website URL: anything for now, e.g. your future domain
4. **Keys and tokens** → OAuth 2.0 **Client ID** and **Client Secret** → put them in `.env.local`.
5. Restart `npm run dev`, open Studio → Settings → **Connect X**, and approve. Tokens are stored in `.data/db.json` and refreshed automatically (`offline.access` scope).

Scopes requested: `tweet.read tweet.write users.read offline.access`.

### Connecting Facebook and Instagram

1. Instagram must be a **Business or Creator** account linked to the **Unwired Brain Facebook Page** (Instagram → Settings → Account type and tools / Linked accounts).
2. https://developers.facebook.com → My Apps → **Create app** → use case **Other** → type **Business**. Name it e.g. "Unwired Brain Studio".
3. Add products: **Facebook Login for Business** and **Instagram** (API setup with Facebook login).
4. Facebook Login for Business → Settings → **Valid OAuth Redirect URIs**: `https://unwiredbrain.com/api/meta/callback` only. "Enforce HTTPS" is locked on, so an `http://127.0.0.1` entry makes the whole save fail (connect from the live site; local dev shares the same database and connection). Check with the Redirect URI Validator. App settings → Basic also needs App domains `unwiredbrain.com`, privacy URL `https://unwiredbrain.com/privacy` and a category, and saves fail silently if the optional Data Protection Officer section is half-filled.
5. App settings → Basic: copy **App ID** and **App Secret** → Vercel env `META_APP_ID`, `META_APP_SECRET` (Production) and `.env.local`; redeploy.
6. Keep the app in **Development** mode: it works for its admins (Sam) without App Review.
7. Studio → Settings → **Connect Facebook & Instagram** → tick the Unwired Brain Page (and its Instagram) → allow all permissions.

Permissions requested: `pages_show_list, pages_read_engagement, pages_manage_posts, business_management, instagram_basic, instagram_content_publish`.

---

## How it works

```
Publisher RSS/Atom/RDF (70 feeds, every 6h) ──► ingest (dedupe, coverage rank) ──► enrich the listed 40 (og:image + text) ──► .data/db.json
                                                              │
Studio: News ─► Story ─► comment ─► Clean with AI (Claude) │
                               └─► Draft posts (Claude + voice examples)
                                        └─► Publish ─► X API  /  website (/p/[id])
```

### Files

| Path | What |
|---|---|
| `src/lib/types.ts` | Data types (Story, Post, VoiceExample, XAuth, DB) |
| `src/lib/store.ts` | JSON-file store with serialised writes. Replace with Supabase |
| `src/lib/topics.ts` | Topics and their publisher feeds. Edit here to change topics/sources |
| `src/lib/ingest.ts` | Parse RSS + Atom (images from media:content / enclosure / inline img), clean outlet names (`OUTLETS` map), dedupe, enrich the listed stories, coverage ranking, duplicate and same-subject filtering (`headlineWords`, `sameStory`, `nameWords` incl. two-word names, `subjectsOf`, `sameSubject`, `nameAndWord`), `latest()` (options: `topic`, `limit`, `perOutlet`, `posts`), `doneToday()` |
| `src/lib/newsletter.ts`, `src/components/NewsletterSignup.tsx`, `src/app/studio/newsletter/` | Substack newsletter: switch, weekly issue builder, signup box, studio page |
| `src/lib/share.ts`, `src/lib/queue.ts` | Manual share links (X intent, Facebook sharer, Instagram caption, account links) and the write-several queue |
| `src/app/studio/news-picker.tsx`, `src/app/studio/posted/[slug]/channel-share.tsx` | Multi-select news list; manual share panel |
| `src/lib/topics.ts` | Topics, feeds and `UK_FEEDS` (feeds whose stories count as UK) |
| `src/lib/sources.ts` | Outlet tiers (+ `isUKOutlet`): reliable + free (3), free specialist (2), unknown / partly paywalled (1), paywall or sign-up (0). Edit here to change which version of a story wins |
| `src/lib/article.ts` | Fetch an article page → title, source, description, paragraph text (uses undici, see gotchas) |
| `src/lib/ai.ts` | `cleanComment()` and `draftPosts()` via AI SDK 7 + AI Gateway, with the editorial rules in the system prompts; rule-based fallbacks |
| `src/lib/x.ts` | X OAuth 2.0 PKCE, token refresh, `postToX(text, quoteTweetId?)` |
| `src/lib/xlen.ts` | X character count (URLs = 23), tweet-ID-from-URL |
| `src/app/studio/actions.ts` | Server actions: refresh, skip, add link, attach article, clean, draft, publish, disconnect X |
| `tools/youtube-download/`, `src/lib/youtube.ts`, `src/lib/ytdlp-core.ts`, `scripts/package-youtube-tool.mts` | Mac YouTube tool: zero-dependency Node server (ping / Quit / idle auto-quit in app mode) + page + app launcher; link parsing, format options and yt-dlp args (pure, unit tested); tool fetching and runner (`UB_YTDLP_FAKE=1` in Playwright, which starts the tool on port 4546); app + DMG packager |
| `src/app/studio/*` | Studio pages: News (latest list), story editor, add link, posted (+ share), settings |
| `src/app/api/x/{connect,callback}` | X OAuth routes |
| `src/app/page.tsx`, `src/app/starred`, `src/app/account`, `src/app/actions.ts` | Public news feed (For you / Latest / topics / search / Most read / swipe deck), Starred, Your account; reader server actions (`reactTo`, `finishOnboarding`, `saveTopics`, `signOut`, `deleteAccount`) |
| `src/lib/feed.ts`, `src/lib/recommend.ts`, `src/lib/news.ts` | Feed items (`clusterStories`, `takeItems`, `searchItems`, `inTopics`, `leaderboard`), For you ranking + swipe deck (pure, unit tested), cached loader `allItems()` |
| `src/lib/google.ts`, `src/lib/social.ts`, `src/lib/viewer.ts`, `src/app/api/auth/*`, `src/app/api/events` | Google sign-in + reader cookies; readers' accounts / reactions / read counts storage; current reader; read/view beacon |
| `src/components/feed/` | FeedCard + CardShell (like/dislike/star/share), SwipeDeck, Trending, Account (avatar, Google button), ViewTracker, icons |
| `src/app/p/[id]`, `src/app/takes/[slug]` | Take pages (old `/p/<id>` redirects) |
| `src/lib/quote-card.tsx` | Branded share-card renderer (next/og, Chillax OTF from `assets/fonts/`) |
| `src/app/p/[id]/opengraph-image.tsx`, `src/app/api/card/[id]` | OG image per post; downloadable square/wide cards |
| `src/app/icon.svg`, `src/app/apple-icon.tsx` | Favicon (brain mark on a disc, heavier stroke; inverts in dark tabs; generated) and 180px iPhone home-screen icon |
| `src/lib/brand-mark-svg.ts`, `src/lib/brand-mark.tsx`, `scripts/brand-assets.mts`, `public/brand/` | The brain mark: single source of truth, React component (DOM + next/og), asset generator, exported avatars |
| `src/lib/meta.ts`, `src/app/api/meta/*` | Facebook/Instagram OAuth + posting |
| `src/app/studio/posted/[slug]/channel-share.tsx` | Share to your accounts panel |
| `src/app/{robots,sitemap}.ts`, `src/app/feed.xml`, `src/app/opengraph-image.tsx`, `src/lib/site.ts` | SEO |
| `tests/`, `playwright.config.ts`, `vitest.config.mts`, `.github/workflows/ci.yml` | Tests and CI |
| `src/components/` | Logo, SiteHeader, Loading skeleton, StoryImage (hot-linked image or branded tile) |

### Product rules (keep these)

- **Sam's comment is never reworded** beyond spelling, grammar and punctuation. Strong language stays.
- **Second opinion:** if the comment may rest on a misreading of the article, show a neutral heads-up ("so I don't look like an idiot"). It never blocks posting and never judges the opinion itself.
- **Supporting facts** come only from the article. Nothing invented. Paraphrase; never copy article text.
- **Credit the source:** quote the publisher's X post when Sam pastes its link; otherwise append the article link. The website always links the original.
- **Voice learning:** every posted text is saved as a voice example. Plan: manual → AI drafts + approve → autopilot per topic/platform once edits are small (see blueprint).
- **Sam picks, Claude doesn't curate taste:** every kind of news is fetched; Sam chooses what to write about.
- **Website first, then share by hand** on Unwired Brain's X, Facebook and Instagram. No automatic posting for now.
- **UK first:** Sam is in the UK, so UK stories lead the list unless a world story is far bigger.
- **No duplicate news** on the list (nothing posted in the last 3 days, nothing twice in the fetched list): one version per story and one story per subject, from the most reliable outlet Sam can read without registering.
- Design: monochrome (brain mark), **robin red = Sam's own words**. Chillax for headings, Roboto Slab for reading, IBM Plex Mono for labels. Phone-first.

### Gotchas

- **The shared news list is cached** (`loadFeed()` in `src/lib/news.ts`, `"use cache"`, tag `news`). Anything that changes stories or takes for the public feed must call `updateTag(NEWS_TAG)` (server actions) or `revalidateTag(NEWS_TAG, "max")` (route handlers), or readers see it up to 5 minutes later. Local scripts that edit the database don't refresh it.
- **Next.js 16.5 with Cache Components is on** (`next.config.ts`). Any page that reads data needs a Suspense boundary close to it. Studio routes each have a `loading.tsx`; public pages wrap their data component in `<Suspense>`. Without this you get "encountered uncached data during prerendering or a navigation".
- With Cache Components, a GET route handler that doesn't read the request gets **prerendered as static at build time**. Call `await connection()` (from `next/server`) in handlers that must run per request (e.g. `/api/x/connect`). Client components using `usePathname()` must sit inside `<Suspense>` (see `studio/layout.tsx`).
- Read `node_modules/next/dist/docs/` before writing Next.js code (see `AGENTS.md`). Verify AI SDK APIs in `node_modules/ai/docs/`.
- `params` / `searchParams` are Promises. Use `PageProps<"/route">` / `LayoutProps<"/route">` (run `npx next typegen` if types are missing).
- **Yahoo (and others) send more than 16KB of headers**, which Node's built-in fetch rejects (`UND_ERR_HEADERS_OVERFLOW`). `article.ts` uses `undici` with `maxHeaderSize: 128KB`.
- **Google News RSS was dropped** (2026-12-03): its links hide the article behind a JavaScript redirect, so there's no image or text. Decoding them needs an unofficial Google endpoint, which we don't use. Publisher feeds are used instead. The Guardian returns 403 to automated readers; Yahoo Finance has no general RSS.
- **Images are hot-linked from publishers** (`referrerPolicy=no-referrer`). Share cards embed the article image; that's common for link previews but is someone else's photo, so consider an option to leave it out before scaling up.
- `next/og` only accepts ttf/otf/woff fonts (not woff2), hence `assets/fonts/*.otf`.
- **Vercel AI Gateway free tier does not include Claude** (tested 2026-12-03). Sam doesn't want to pay, so the default is `deepseek/deepseek-v4-flash`. Free-tier models that answered: `deepseek/deepseek-v4-flash`, `google/gemini-2.5-flash`, `openai/gpt-oss-120b`, `moonshotai/kimi-k2`, `zai/glm-4.6`. DeepSeek gave the best result (no arguing with the opinion, right supporting facts); Gemini 2.5 Flash argued with the opinion and misattributed a headline. Meta Llama is blocked from the UK. Claude/Gemini consumer subscriptions don't include API access.
- **X API is pay-per-use** (Developer Console → Billing → Credits). With no credits, `POST /2/tweets` fails with "credits depleted". The free path is the X web intent `https://x.com/intent/post?text=…` (`intentUrl()` in `xlen.ts`); it must open inside the user's tap or phones block the popup. Autopilot to X would need paid credits.
- X length: the studio counts what actually goes to X (the X box, or the comment when it's empty) plus 23 for the link, and blocks posting over 280. Fixes: "Use the first sentences" (`fitForX` trims whole sentences, never rewords) or "✦ Draft a short X version". The website keeps the full take.
- Drafts: if the X post is over 280 (with the link), `draftPosts` retries once with feedback, then falls back to the comment alone.
- **Read the clock with `await io()` first** (from `next/cache`) in server components that use `Date.now()` (`getViewer()`, the feed): with `partialPrefetching` Next prerenders pages with cookies at runtime and otherwise fails with "encountered the unstable value `Date.now()` while prerendering".
- Stars carry `starred_at` (column added automatically to `ub_reactions`); stars from before the column existed have none and count straight away.
- **A server action that sets a cookie makes Next refresh the page.** The first like sets `ub_anon`, so anything that depends on "has reacted" re-renders; the swipe deck therefore only hides on its own cookie (`ub_onboarded`).
- Reader cookies (`ub_user`, `ub_anon`, `ub_onboarded`) are also `Secure` only when `APP_URL` is https, for the same WebKit reason as below.
- The studio session cookie is `Secure` only when `APP_URL` is https (WebKit on Linux drops Secure cookies on http://127.0.0.1, which broke CI once).
- X OAuth cookies are per host, so open the app at the same host as `APP_URL`.
- `design/` holds large PSD/AI files. Consider Git LFS or ignoring them before pushing to a remote.

---

## Roadmap

1. ~~Feed + comment + website~~ ✅ (this prototype) → add studio login, move to Supabase, deploy on Vercel, hourly ingest via Vercel Schedules.
2. **Socials:** X ✅ code → Meta app (Facebook Page, Instagram Business/Creator linked to the Page, Threads) with auto-generated quote-card images for Instagram → YouTube later (no API for community posts; a weekly video/Short instead).
3. **Drafts from one line:** track edit size per draft; hold rules for insults / unsupported figures.
4. **Autopilot:** per topic + platform, 15-minute cancel window, weekly summary.
5. Find the publisher's own X post automatically (needs X search, which is a paid tier); for now Sam pastes it.

### Open decisions

- Monetisation: site is AdSense-ready. To switch on: apply at adsense.google.com with unwiredbrain.com → set `NEXT_PUBLIC_ADSENSE_CLIENT` in Vercel (production) → redeploy. For UK/EEA personalised ads Google requires a **Google-certified CMP**: enable AdSense → Privacy & messaging → European regulations message (free); our banner + Consent Mode then acts as the fallback/settings link. Vercel Analytics needs no consent.

- Git/GitHub: not set up yet (Sam chose to wait, 2026-12-03). Deploys go from this folder with `npx vercel@latest deploy --prod`.

- Topics: currently Markets & crypto, AI & tech, AI music, Indie apps, World (edit `src/lib/topics.ts`).
- English only, or Italian too?
- Should autopilot ever post insults as written, or always hold them?
- ~~Which logo leads?~~ Brain mark (2026-12-04).
- Domain name.

---

## Changelog

- **2026-12-16.** **Speed:** server functions run in London (`regions: ["lhr1"]` in vercel.json, next to the Neon database; they were in Washington, iad1); the shared news list is built once and kept in memory (`"use cache"` in `loadFeed()`, tag `news`, refreshed by the ingest job with `revalidateTag` and by studio posts with `updateTag`, at most every 5 minutes otherwise); the public read loads only the last 10 days of stories; visited pages stay in the browser for 60 s (`experimental.staleTimes.dynamic`), with likes/stars remembered across pages (`reactions-store.ts`); lighter artwork (dot pattern); no whole-project tracing of local file paths (`turbopackIgnore`).

- **2026-12-15.** No repeated pictures: each subject now has up to ~20 wide, freely licensed Commons photos (plus its main Wikipedia image); each story starts at a different one and skips photos other stories already use (`pickFresh`, `newPictureContext`). Existing Wikimedia pictures were re-picked. A picture already shown higher on a page is never shown again on that page (`withoutRepeats` in `FeedPage.tsx`: the later card gets the artwork).

- **2026-12-15.** More real pictures: names are also taken from the story summary (full names like "Joe Root", "Max Malins"; a headline surname widens to the full name), Title Case headlines are recognised (capitals ignored; photo search uses the summary), filler verbs dropped from searches, surname aliases (Trump, Starmer, Putin…); wrong senses rejected (organs, centuries/years). Openverse matches on photo titles only (tags were too loose). Re-ran the lookup for stories that had the artwork.

- **2026-12-15.** Real pictures on cards: freely licensed Wikipedia/Wikimedia photos and logos of the story's subject (credited, relevance-checked), then strict-match Openverse photos, then our artwork. Replaces Pexels (key issuance paused).

- **2026-12-15.** Pictures are back on cards, safely: free Pexels stock photos matched to headlines (credited; never on sensitive stories) or our own topic artwork (6 designs per topic). Photos switch on with `PEXELS_API_KEY`.

- **2026-12-15.** Google Search Console: domain property `unwiredbrain.com`, verified by a DNS TXT record (`google-site-verification=…` at Squarespace Domains, next to the Mailgun SPF record). Submit `sitemap.xml` there.

- **2026-12-15.** SEO: each topic has its own indexable page **/topics/<id>** ("AI & tech news", own description naming its outlets, canonical, in the sitemap; prebuilt with `generateStaticParams`; unknown topics are a real 404 via `proxy.ts`). Topic chips/links now use these paths (old `/?topic=` links canonicalise to them). Search results (`?q=`) are `noindex, follow`. The feed page lives in `src/components/feed/FeedPage.tsx` (used by `/` and `/topics/[topic]`). Gotcha: Next keeps the previous page hidden for back/forward, so tests count `:visible` cards after client navigation.

- **2026-12-15.** Avatar in the header now opens a menu: name/email, Your account, Starred, **Sign out**. Local JSON store: cross-process lock + atomic writes (tests were flaky; production uses Neon).

- **2026-12-15.** Google sign-in and Google Analytics 4 switched on in production (cookie banner now shows; GA loads only after Accept).

- **2026-12-15.** **Deployed** the news feed, Insights, safe-to-monetise rules and For publishers page to unwiredbrain.com. Google sign-in and GA4 stay hidden until their IDs are set.

- **2026-12-15.** **Safe to monetise:** no publisher photos on public pages or share cards (text cards; switch `UB_PUBLISHER_IMAGES`), teasers ≤200 characters, publisher opt-out list, new **/publishers** page. Fix: the local JSON stand-in for the database is now written atomically (reads could see half-written files).

- **2026-12-15.** Fix: the Share menu on feed cards was cut off by the card (overflow hidden); now opens fully over the cards below. Test checks every menu item is on top and clickable.

- **2026-12-15.** Analytics for monetisation: **Studio → Insights** (audience, opt-ins, opens/seen/searches, interests by topic, outlets, top searches, setup status) + **leads CSV**; **email opt-ins** (weekly roundup, partner offers) on Your account + a one-time sidebar card; **Google Analytics 4** behind the cookie banner (dormant until `NEXT_PUBLIC_GA_ID`); events store topic/outlet, searches counted, counts kept 90 days. Privacy policy updated. **Swipe deck removed** from the web (Sam: for a future phone app). Tests: `tests/unit/insights.test.ts`, leads/insights e2e.

- **2026-12-15.** Most read board no longer shows view counts (Sam); views still count towards the order, reads are still shown.

- **2026-12-15.** Feed rule change (Sam): **likes and dislikes no longer hide or reorder anything** (dislike is a toggle like the heart); **only stars shape For you, and only from the next news fetch** (no reordering while reading). Read counts no longer affect For you. Swipe deck copy updated. Fixed a bug where starring a story cleared its like (local file store).

- **2026-12-15.** **New purpose: the home page is now a social-style news feed** for readers (built and tested locally, not deployed yet). Latest news from reputable outlets in every topic, deduplicated; topic chips, search, For you / Latest / Starred; like / dislike / star (works without an account, moves to the account on sign-in); stars and likes rank related stories first ("Related to a story you starred"); first-visit Tinder-style swipe deck with tactile ✕ ★ ♥ buttons; Most read leaderboard from article opens and views (cookieless counting); Sign in with Google (dormant until the OAuth client exists) with Your topics and Delete account; Sam's takes stay in the feed as "Take" cards. Header: avatar / Sign in + theme; social links and Studio moved to the footer. Privacy policy updated (accounts, reactions, counts). Comments postponed. Tests: 3 new unit files (feed, ranking, sign-in), new `tests/e2e/feed.spec.ts` (deck, drag, reactions, Starred, topics, search, Most read, sign-in, topics, delete account).

- **2026-12-15.** YouTube tool: **Trim (optional)** Start / End boxes (1:30, 1:02:05 or seconds) download only that part, cut exactly (`--download-sections` + `--force-keyframes-at-cuts`; without the latter audio ignored the start). Same checks on the page and the server (`parseTime` / `trimRange` sent to the page), file names get e.g. ` (1m23s-2m05s)`. Tested for real (MP4/MP3/M4A/WebM clips exactly 7 s). Released as **`youtube-download-v1.3.0`** (signed + notarized). Unit + e2e tests.
- **2026-12-15.** YouTube app **v1.2.0** signed with Sam's Apple Developer ID and notarized by Apple, so it opens straight away (no "Apple could not verify" warning). Compiled universal launcher (Intel + Apple silicon) replaces the script executable, as notarization requires; the packager signs, notarizes and staples automatically when the certificate and the `youtube-download` notary profile are on the Mac.
- **2026-12-15.** YouTube tool is now a single Mac app, **Unwired Brain YouTube Download.app** (release `youtube-download-v1.1.0`): drag it to Applications, open it, the browser shows the tool; Quit button, quits itself ~3 minutes after the tab closes, opening it again reopens the page; asks for Node.js if missing; own icon (brain mark + red download badge). The `.command` launcher is gone. Tests for ping/Quit protection.
- **2026-12-15.** YouTube tool ships as a **.dmg** instead of a zip (drag the folder to Applications); release `youtube-download-v1.0.0` updated.
- **2026-12-15.** YouTube download is now a standalone Mac tool (`tools/youtube-download/`, double-click launcher, no npm install, Node 22.18+ only), released as `youtube-download-v1.0.0` with its own zip; the studio page `/studio/download` and its route are removed from the website. New **Tools** section in this README. yt-dlp refreshes weekly. Tests: the tool in Playwright (fake mode), 404 check for the old page.
- **2026-12-14.** YouTube blocked the live download page ("not a bot" check on cloud servers). Added `YTDLP_COOKIES` (spare-account cookies, raw or base64, private copy per run) and logging of yt-dlp's exact error. Tests.
- **2026-12-14.** Hidden YouTube download page at `/studio/download` (studio login, not in the menu): paste a link, download MP4 at any available size, WebM, or audio only as MP3 / M4A / Opus / WAV, via yt-dlp + ffmpeg fetched on first use. Plain-English errors (blocked by YouTube, private, unavailable, too big). Unit + e2e tests (fake mode, YouTube never called in CI).
- **2026-12-07.** First GitHub release, **v0.2.0** (Releases page has the source zip plus the brain-mark icons and social avatars). README shows the brain mark at the top (white in dark mode). Deployed.
- **2026-12-06.** Monetisation plan: AdSense now (already wired, waiting for the publisher ID), newsletter now on Substack, affiliate links next. Built the Substack newsletter: signup box on home/takes/footer and a studio Newsletter tab that turns the week's takes into a copy-paste issue (hidden until `NEXT_PUBLIC_SUBSTACK_URL`). Fixed red buttons in dark mode (dark text on red for AA contrast). Tests.
- **2026-12-06.** New direction: news every 6 hours from 11 categories (added UK, Politics, Health, Sport, Film & TV; 70 feeds), studio home is "Latest news" with category chips and multi-select ("Write all N" queue), the editor posts to unwiredbrain.com only, then a share page with manual X / Facebook / Instagram buttons tied to the Unwired Brain accounts and "Mark as shared". Dedup now also skips stories posted in the last 3 days and recognises two-word names ("Manchester City") and name + word matches. Editor uses unique ids (Next keeps visited pages mounted). Tests updated.
- **2026-12-05.** UK first: 5 UK feeds + City A.M., Sky business, The Register, TechRadar, Guardian music (52 feeds); UK stories (UK feed or UK headline) get a ranking boost, UK outlets win ties; World topic renamed "UK & world"; streaming guides dropped. Tests.
- **2026-12-05.** No more duplicate news: tonight's list shows each story once (headline matching with synonyms like crash/plunge, plus one story per named subject learned from sentence-case headlines), hides other outlets' versions of stories already handled, and picks the most reliable outlet readable without signing up (new `src/lib/sources.ts`), falling back to the next best when an outlet has used its 2 slots. Unit tests + e2e fixture with a BBC/NYT duplicate.
- **2026-12-04.** Facebook + Instagram "Share to your accounts" panel (Meta Graph API), JPEG share cards; Vitest + Playwright (iPhone 17 Pro, iPad mini, desktop) with axe WCAG 2.2 AA in GitHub CI; AA colour fixes; SEO (sitemap, robots, RSS, canonical, JSON-LD, default OG image, skip link). New logo: the brain mark replaces the piano mark everywhere (header, studio, login, fallback tiles, favicon, iPhone icon, OG + share cards), with a generator for the favicon and 2048px social avatars in `public/brand/`; tests for both.
- **2026-12-03.** Blueprint artifact created and refined (evening ritual, one-line comments, second opinion, phone-first, existing channels). Prototype scaffolded: Next.js 16.5 + Tailwind 4 + AI SDK 7. Tonight feed from Google News RSS, add by link, Clean with AI, drafts, X OAuth + posting with quote/link credit, public website, voice examples. Local JSON storage. Switched the AI default to free DeepSeek V4 Flash, tightened prompts (no third person, no misattribution, opinions aren't flags, thorough commas), added an X length retry, and added friendly gateway errors. X API returned "credits depleted" → added the free "Open in X app" flow (default), a "post on website, then share it on X" option, Open Graph tags on post pages, and made the website post independent of X failures. Share buttons on every take (site + studio). AdSense-ready: privacy policy, ads.txt, consent banner (dormant until publisher ID). Readable /takes/<slug> URLs (old /p links redirect) and Vercel Web Analytics. More news variety: 43 feeds across 6 topics (new: Science & space), max 2 stories per outlet, 24 per night; site header shows X / Instagram / Facebook as icons. Added favicon + iPhone icon from the piano logo; removed the YouTube link from the site header for now. Moved to the custom domain unwiredbrain.com (deleted the old Astro Vercel project). Added post editing and scheduling (website auto-publishes at the set time; X share reminder). Added light/dark theme switch, heavier Chillax weights, post deletion + double-tap guard and removed the duplicate MoneySuperMarket post. Deployed to Vercel with Neon Postgres, studio password login, guarded server actions and an hourly Vercel Schedule for ingest. Switched the feed from Google News to publisher RSS/Atom feeds with images, coverage ranking and clean outlet names; added article images across the studio and site, and branded share cards (OG image + square/wide downloads).
