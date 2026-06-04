# JobTally — Application Tracker

A quiet ledger for your job hunt. A Chrome (Manifest V3) extension that
**automatically tallies job applications** you submit on **LinkedIn, Seek,
Indeed and Glassdoor**, with a hand-drawn tally-mark dashboard, per-site
breakdown, manual logging, and CSV export.

![JobTally popup — tally-mark dashboard with per-site breakdown and recent applications](screenshot.png)

## Features

- **Automatic detection** — content scripts watch each site for its
  "application submitted" signal (confirmation URLs + success phrases) and
  log the job title, company, site and link. No clicking required.
- **Cross-origin attribution** — Indeed's apply flow hops to
  `smartapply.indeed.com`, and Glassdoor Easy Apply rides on Indeed's flow.
  JobTally stashes the last job you viewed so applications get attributed
  to the right site with the right title.
- **Deduplication** — revisiting a confirmation page or re-opening a job
  never double-counts (keyed on canonical URL and site+company+title).
- **Toolbar badge** — this week's count, always visible.
- **Ledger popup** — total + weekly tally marks, per-site bars, recent
  entries (click to reopen the posting), delete, manual "log by hand"
  fallback, CSV export.
- **Local-only** — everything lives in `chrome.storage.local`. Nothing
  leaves your machine.

## Install

JobTally isn't on the Chrome Web Store (yet), so you install it manually.
It takes about a minute and works in **Chrome, Brave, Edge, Arc** and any
other Chromium browser.

### 1. Get the code

Either:

- **Download** — click the green **Code** button above → **Download ZIP**,
  then unzip it somewhere permanent (e.g. `~/Extensions/job-tally`), **or**
- **Clone** — `git clone https://github.com/<your-username>/job-tally.git`

> ⚠️ Don't delete or move the folder afterwards — the browser loads the
> extension from it directly. Removing the folder breaks the extension.

### 2. Load it into your browser

1. Open the extensions page:
   - Chrome / Arc: `chrome://extensions`
   - Brave: `brave://extensions`
   - Edge: `edge://extensions`
2. Toggle **Developer mode** on (top-right corner; left sidebar in Edge)
3. Click **Load unpacked** and select the `job-tally` folder
   (the one containing `manifest.json`)
4. Pin JobTally: click the puzzle-piece icon in the toolbar, then the pin
   next to JobTally

### 3. Use it

Browse jobs on LinkedIn, Seek, Indeed or Glassdoor as usual. When you
submit an application, JobTally logs it automatically — click the toolbar
icon to see your tally. Refresh any job-site tabs that were already open
before you installed.

### Updating

Download the latest ZIP (or `git pull`), replace the folder's contents,
then hit the **↻ reload** button on JobTally's card in the extensions page.

> Firefox isn't supported out of the box — it needs minor manifest tweaks
> (`browser_specific_settings` and a `background.scripts` fallback).

## How detection works

```
content/sites.js     per-site config: isJobPage / extract / isSuccess
content/detector.js  engine: capture job context → watch for success → report
background.js        service worker: dedupe, persist, badge
popup/               the ledger UI
```

1. **Capture** — while you read a posting, the detector scrapes
   title/company and stashes it (`lastViewedJob`, 30 min TTL).
2. **Detect** — a debounced `MutationObserver` + URL polling (these are
   all SPAs) checks the site's `isSuccess()`: confirmation URL patterns
   like Seek's `/apply/success`, or text like "your application was sent".
3. **Report** — freshest scrape wins, stash fills the gaps; the background
   worker dedupes and saves.

## Honest caveats

- Job sites redesign constantly, so **selectors will rot**. Detection
  degrades gracefully: text phrases rot slower than CSS classes, and the
  manual-add button means the ledger stays useful regardless. All per-site
  quirks live in `content/sites.js` — fixing a site is a one-file change.
- External "Apply on company site" redirects (to Workday, Greenhouse, etc.)
  aren't auto-detected — log those manually. Adding ATS detectors is the
  natural v2: a new entry in `sites.js` + a manifest match pattern.

## Roadmap ideas

- Application status pipeline (applied → interview → offer/rejected)
- Greenhouse / Lever / Workday / Ashby detectors
- Weekly goal + streak
- Charts (applications over time)
