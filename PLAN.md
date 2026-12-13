# MusicBundle: plan and architecture

> This document changes as the project grows. When something lands, tick it in the [roadmap](#7-roadmap)
> and update the [stats catalog](#6-stats-catalog). The code is the source of truth for details;
> this file explains the overall structure and the reasons behind it.

## 1. Goal

A dashboard that turns Spotify listening-history exports (the zip, or the JSON files in it) into
stats and charts: how much you listen, to what, when, and how. It runs entirely in the browser.
Files are read locally and never uploaded.

**Principles**

1. **Normalize early.** Every input format becomes one `Play` type at the ingest boundary.
   Nothing after ingest knows or cares which export a play came from.
2. **Pure core, thin UI.** Parsing, filtering and stat computation are plain TypeScript
   functions (no React, no DOM). They are unit-testable, and ingest already runs unchanged in a
   Web Worker.
3. **Registries, not wiring.** Input formats, grouping dimensions and dashboard stats are each a
   list in one file. Adding one means one new file plus one line in that list.
4. **Capability-gated.** Each stat declares the data it needs (`album`, `skipped`, `platform`…).
   If the loaded files lack it, the card says what's missing instead of showing wrong numbers.
5. **Private by default.** Personal fields (username, IP address, user agent) are dropped during
   normalization; from a zip, only the listening-history files are even opened. What's saved
   between visits is the normalized plays, in this browser only, with a "Forget my data" button.
   Real exports belong in the gitignored `data/` folder.

## 2. Stack and commands

| Concern | Choice | Notes |
|---|---|---|
| Build / dev server | Vite 8 | Instant reload, no config for TS/JSX |
| UI | React 19 + TypeScript 7 (strict) | Path alias `@/` → `src/` |
| Tests | Vitest 5 + Testing Library | Node for pure code, jsdom for components (`*.test.tsx`); `TZ=UTC` pinned in `vite.config.ts` |
| Charts | Own primitives in `src/charts/`, plain SVG and HTML/CSS | No chart library: the whole app is ~91 KB of JS gzipped |
| Zip | `fflate` | Only in the ingest worker |
| Storage | IndexedDB (normalized plays), localStorage (preferences) | Both in this browser only |
| Styling | Plain CSS + design tokens in `src/styles/theme.css` | Light and dark mode from one token set, plus a theme choice in Settings |
| Node scripts | `tsx` | This machine's Node is built without TypeScript stripping |

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on http://localhost:5173. Add `?sample` to start with generated data loaded |
| `npm run check` | Typecheck + all tests. Run before calling anything done |
| `npm run test:watch` | Tests in watch mode |
| `npm run build` | Typecheck + production build to `dist/` (a static site) |
| `npm run sample` | Writes a fake extended export to `data/sample/` to test the upload path |

## 3. Input formats

| Export | Files | Period | Fields used | Adapter |
|---|---|---|---|---|
| **Extended streaming history** | `Streaming_History_Audio_*.json`, `Streaming_History_Video_*.json` (older: `endsong_*.json`) | Whole account lifetime | `ts`, `ms_played`, `master_metadata_track_name`, `…_album_artist_name`, `…_album_album_name`, `spotify_track_uri`, `episode_name`, `episode_show_name`, `spotify_episode_uri`, `audiobook_title`, `audiobook_chapter_title`, `platform`, `conn_country`, `reason_start`, `reason_end`, `shuffle`, `skipped`, `offline`, `incognito_mode` | `spotifyExtended.ts` |
| **Account data, music** | `StreamingHistory_music_*.json` (older: `StreamingHistory*.json`) | About the last 12 months | `endTime`, `artistName`, `trackName`, `msPlayed` | `spotifyBasic.ts` |
| **Account data, podcasts** | `StreamingHistory_podcast_*.json` | About the last 12 months | `endTime`, `podcastName`, `episodeName`, `msPlayed` | `spotifyBasic.ts` |

**Quirks the ingest layer handles**

- Both formats store when playback **ended**, in **UTC**: `ts` is ISO 8601, `endTime` is `"YYYY-MM-DD HH:mm"`.
- **Local time where played:** ingest gives every play a `localTime` in the time zone of its
  `conn_country` (DST-aware), so "what did I play at night" means night *where you were*.
  Plays without a country (the account-data export, or `"ZZ"`) use the viewer's own zone.
  Countries spanning several zones use their most populous one (US → New York, RU → Moscow);
  Settings has a zone picker for each such country in the data, and a "my time zone for every
  play" mode.
- Extended records with no track, episode or audiobook metadata are dropped and counted in the load report.
- `skipped` and `shuffle` can be `null` in older records. They become `undefined` ("unknown"), never `false`.
- Platform strings changed over the years (`"Android OS 9 API 28 (samsung…)"` vs `"android"`).
  `platformFamily()` maps them to Android / iOS / Windows / macOS / Linux / Web / Speakers, TV & other.
- A single JSON object (like `testfile.json`) is accepted as well as the usual array.
- **Both exports loaded:** the extended plays win wherever the two overlap. Account-data plays
  newer than the extended export's last play are kept. Exact duplicates (the same file loaded
  twice) are removed. Both cases appear as notes in the load report.
- Non-history JSON files from the export (`Userdata.json`, `Playlist1.json`…) are listed as
  skipped, not treated as errors.
- **The whole `my_spotify_data.zip`** can be dropped. Only entries whose file name matches an
  adapter's `filePattern` are decompressed; the rest (account details, payments…) stay unopened.
  JSON files are recognized by name, zips by content. A UTF-8 byte-order mark is fine.

## 4. Architecture

### Data flow

```
 PAGE (main thread)                          INGEST WORKER (src/worker/ingest.worker.ts)
                                         │
 dropped files, ?sample, start-up,       │   readInputs(): zip → only listening files → JSON.parse
 a time-zone change ── askWorker() ─────►│     → normalizeSource(): detect format, normalize
                       worker/client.ts  │     → NormalizedSource[] {report, plays}  (kept in memory)
                                         │            │  ▲
                                         │     saved ▼  │ restored on start-up
                                         │       IndexedDB (packed columns, normalized plays only)
                                         │            │
                                         │   buildDataset(sources, time-zone options):
                                         │     dedupe, resolve overlap, localize, sort, summarize
 Dataset ◄─ unpackPlays() ◄──────────────│── PackedDataset (typed arrays, transferred, not copied)
   │
   Filters (period, country, content kinds, count toggle) ── applyFilters() ── filtered Play[]
                                                                                    │
   STATS registry ──► StatCard ──► compute(plays, ctx) ──► View(result)  ◄──────────┘
                      capability gate · error boundary · empty state · table view
```

Raw JSON is dropped as soon as each file is normalized. The worker keeps the normalized sources,
so a time-zone change only reruns `buildDataset` (no files needed), and "Add files" appends.
Requests run one at a time, in order. Local times are never saved: they depend on settings.

### Layers and the dependency rule

```
lib      ◄── core ◄── ingest ◄── worker   (its own thread; storage.ts uses IndexedDB)
  ▲          ▲                     ▲
  │          │                     │ messages (worker/protocol.ts)
charts ◄── stats ◄── app ──────────┘ via worker/client.ts
```

- **`lib/`, `core/`, `ingest/` and every `stats/*/compute.ts` are pure TypeScript.** No React, no DOM.
- Only `app/`, `charts/` and `stats/*/View.tsx` / `index.tsx` render.
- `app/` imports only *types* from `ingest/`: reading, parsing and saving stay in the worker
  bundle, out of the page's JavaScript.
- There is no chart library. Stats draw through `charts/`, which is plain SVG and HTML/CSS.

### Folder structure

```
MusicBundle/
├── PLAN.md                  this file
├── CLAUDE.md                short working rules for Claude Code sessions
├── README.md                quick start
├── index.html               Vite entry
├── vite.config.ts           Vite + Vitest config, @ alias, TZ=UTC for tests
├── tsconfig.json            strict TS, noEmit (Vite transpiles, tsc only checks)
├── scripts/
│   ├── write-sample.ts      npm run sample → data/sample/*.json
│   └── gen-country-timezones.ts  regenerates src/lib/countryTimeZones.ts from zone.tab
├── data/                    (gitignored) put your real exports here
└── src/
    ├── main.tsx             React root
    ├── core/                the domain model
    │   ├── types.ts           Play, Dataset, FileReport, CAPABILITIES
    │   ├── capabilities.ts    detect what a dataset contains
    │   ├── dimensions.ts      ways to group plays: artist, track, album, show, platform…
    │   ├── filters.ts         global filters, applyFilters(), settingsFor()
    │   ├── settings.ts        count threshold (30 s), top-N size
    │   ├── preferences.ts     settings + time-zone options + theme; forgiving parser
    │   └── packedPlays.ts     plays ⇄ typed-array columns (worker hand-off, saved data)
    ├── lib/                 generic helpers
    │   ├── aggregate.ts       one-pass groupBy, topN
    │   ├── format.ts          ALL number/duration/date formatting
    │   ├── time.ts            ALL calendar bucketing (takes Play.localTime), Day/Week/Month periods
    │   ├── timezone.ts        UTC → local time where played, cached offsets, zone choices
    │   └── countryTimeZones.ts  country → IANA zone, + every zone of multi-zone countries (generated)
    ├── ingest/              raw JSON → Dataset
    │   ├── formats/
    │   │   ├── types.ts         FormatAdapter interface
    │   │   ├── index.ts         FORMATS registry
    │   │   ├── fields.ts        safe readers for untrusted JSON
    │   │   ├── spotifyExtended.ts
    │   │   └── spotifyBasic.ts  music + podcast adapters
    │   ├── platform.ts        platform string → device family
    │   ├── ingest.ts          normalizeSource(), buildDataset() (dedupe, overlap, local time), summarize()
    │   └── readFiles.ts       File[] (JSON or zip) → NormalizedSource[], with progress
    ├── worker/              the ingest worker and its page-side client
    │   ├── ingest.worker.ts   read, save, restore, relocalize, forget; one request at a time
    │   ├── protocol.ts        request / response types
    │   ├── client.ts          askWorker(): one worker per page, unpacks the Dataset
    │   └── storage.ts         IndexedDB: save / load / forget normalized sources
    ├── stats/               one folder per dashboard stat
    │   ├── types.ts           StatModule, StatContext, defineStat()
    │   ├── registry.ts        STATS: the dashboard, in order
    │   ├── tables.test.ts     table views match their charts
    │   ├── summary/           compute.ts · compute.test.ts · View.tsx · index.ts
    │   ├── overTime/          per day / week / month, + table.ts (table view)
    │   ├── heatmap/           hour × weekday, + table.ts
    │   ├── streaks/           longest, latest, longest break
    │   ├── calendar/          GitHub-style day grid per year, + table.ts
    │   ├── firstPlays/        when each top artist was first played, + table.ts
    │   ├── skipRate/          overall + per day / week / month (line with gaps), + table.ts
    │   ├── playModes/         shuffle, offline, private session as a meter list, + table.ts
    │   ├── reasons/           how plays end (reason_end), plain-language labels, + table.ts
    │   └── topBy/             factory: top N of any dimension (platform and country too), + table.ts
    ├── charts/              visual primitives used by stat Views (no Play, plain data in)
    │   ├── StatTile.tsx       KpiRow + StatTile
    │   ├── RankedBars.tsx     ranked horizontal bars with hover/focus tooltip
    │   ├── MeterList.tsx      name · meter · figure per row, each ratio against its own whole
    │   ├── TimeSeries.tsx     SVG: columns ≤ 60 points, else (or form="line") line + wash; null = gap
    │   ├── Heatmap.tsx        CSS-grid heatmap, --heat-* ramp, arrow keys, legend; holes, compact layout
    │   ├── SpanTimeline.tsx   dot + line per row on a shared time axis
    │   ├── DataTable.tsx      table view (TableData), the accessible twin of each chart
    │   ├── SegmentedControl.tsx  a card's own view switch (Day / Week / Month)
    │   └── timeAxis.ts        time ticks (day → year), snapping, round value ticks
    ├── app/                 React shell
    │   ├── App.tsx            layout: header, settings, filters, load report, dashboard grid
    │   ├── useDataset.ts      talks to the worker: restore, add files, sample, relocalize, forget
    │   ├── usePreferences.ts  preferences in localStorage; applies <html data-theme>
    │   ├── SettingsPanel.tsx  counting, time zones, theme, saved data
    │   ├── StatCard.tsx       card: capability gate, error boundary, empty state
    │   ├── FileDrop.tsx       empty state: drop zone, file picker, sample button
    │   ├── LoadProgressBar.tsx  "Reading X · 3 of 12" with a bar
    │   ├── FilterBar.tsx      period, country, content kinds, count toggle
    │   ├── LoadReport.tsx     which files loaded, what was dropped, whether it's saved
    │   └── ErrorBoundary.tsx
    ├── dev/
    │   └── generateSample.ts  deterministic fake extended export (seeded)
    ├── testing/
    │   └── makePlay.ts        test factory (component tests sit next to their component)
    └── styles/
        ├── theme.css          design tokens (light/dark, palette, ramps)
        └── app.css            layout and component styles
```

### Key types (abridged, see the files for full docs)

```ts
// src/core/types.ts: the ONE shape every format is normalized to
interface Play {
  endTime: number;            // epoch ms UTC, when playback ENDED
  localTime: number;          // same instant as wall-clock time where played, read with getUTC*
  timeZone: string;           // IANA zone behind localTime (from country, else viewer's zone)
  msPlayed: number;
  kind: 'music' | 'podcast' | 'audiobook';
  source: FormatId;           // which adapter produced it
  trackName?; artistName?; albumName?; trackUri?;        // music
  showName?; episodeName?; episodeUri?;                  // podcasts
  audiobookTitle?; chapterTitle?;                        // audiobooks
  platform?; platformRaw?; country?; reasonStart?; reasonEnd?;
  shuffle?; skipped?; offline?; incognito?;              // undefined = unknown
}

// src/stats/types.ts: a dashboard card
interface StatModule<R> {
  id: string;
  title: string;
  description?: string;
  requires?: Capability[];            // e.g. ['skipped']
  whenMissing?: 'explain' | 'hide';   // default 'explain'
  span?: 'normal' | 'wide' | 'full';  // grid footprint
  compute(plays: readonly Play[], ctx: StatContext): R;   // pure
  isEmpty?(result: R): boolean;
  table?: boolean;                    // View can render a table twin; card adds a Chart/Table switch
  View: ComponentType<{ result: R; ctx: StatContext; view: 'chart' | 'table' }>;
}
interface StatContext { capabilities: ReadonlySet<Capability>; settings: Settings }

// src/ingest/formats/types.ts: one input format
interface FormatAdapter {
  id; label; service: 'spotify' | …; fidelity: 'extended' | 'basic';
  filePattern: RegExp;
  matches(record): boolean;
  normalize(record): NormalizedPlay | null;   // Play minus localTime/timeZone; null = drop
}

// src/core/dimensions.ts: a way to group plays
interface Dimension { id; label; plural; requires?; key(p): string | undefined; display(p) }

// src/core/preferences.ts: the settings panel, saved in localStorage
interface Preferences {
  settings: { countThresholdMs: number; topN: number };   // → StatContext.settings
  timeZone: { mode: 'played' | 'mine'; overrides: Record<string, string> };  // → buildDataset
  theme: 'system' | 'light' | 'dark';                     // → <html data-theme>
}
```

### Conventions

- **Time:** `endTime` is the true instant (UTC); `localTime` is the wall clock where the play
  happened. Bucket by day, month, year, hour or weekday **only** through `lib/time.ts`, and
  always pass `play.localTime`. Only ingest converts time zones (`lib/timezone.ts`); stats never
  call `Intl` per play.
- **Time zones are an ingest concern:** the options (`Preferences.timeZone`) reach only
  `buildDataset`'s localize step. Stats just read `localTime`.
- **Time vs counts:** listening *time* sums every millisecond. *Counts* (streams, unique
  tracks/artists, play counts in tooltips) include only plays ≥ `settings.countThresholdMs`
  (30 s, Spotify's rule, changeable in Settings). The filter-bar toggle sets it to 0. Short
  plays always stay in the slice, so skip stats keep working with the toggle in either position.
  The skip rate and "How plays end" count every play, short ones included, and call them
  *plays*, not *streams*: most skips are short, so the threshold would hide them.
- **Unknown is not false:** a flag that is `undefined` (older records) is left out of the whole
  a share is taken of, and the card says how many plays that was. A period with nothing to
  divide is `null` and drawn as a gap, never as 0%.
- **Periods:** Day / Week / Month buckets come from `startOfPeriod`, `nextPeriod` and
  `periodStarts` in `lib/time.ts`; `granularityForDays` picks the default (days ≤ 62, weeks
  ≤ 366, months beyond). Period names come from `formatLocalPeriod` in `lib/format.ts`.
- **Preferences** are one object (`core/preferences.ts`) kept in localStorage. `parsePreferences`
  accepts anything and falls back field by field, so old or hand-edited values never break the app.
- **Saved data** is normalized plays only, packed into columns (`core/packedPlays.ts`), in
  IndexedDB (`worker/storage.ts`). Every `NormalizedPlay` field must be listed in
  `NORMALIZED_FIELDS` (TypeScript insists). A missing optional column reads as undefined, so
  adding a field needs no migration. Bump `SAVE_VERSION` only for changes old saves can't survive.
- **Formatting:** only through `lib/format.ts`. Durations: `1,234 h`, `3 h 05 min`, `42 min`.
  Counts: full below 10,000, then compact (`12.9K`). Dates that come from `localTime` use the
  `formatLocal*` functions (they read the date in UTC on purpose); `formatDate` and
  `formatMonthYear` are only for true instants like `endTime`.
- **Table views:** every chart has one. Put a pure `table.ts` (result → `TableData`) next to the
  stat, render it with `DataTable` when the View gets `view === 'table'`, and set `table: true`.
  The table follows the card's own state (e.g. the Day/Week/Month choice).
- **Filters scope everything:** one filter row above the dashboard. Every stat computes on the
  same filtered slice, so numbers always agree. A control that changes only one card's view
  (e.g. month/week) lives inside that card and does not filter.
- **Tests:** every `compute.ts` and every adapter has a test. Build plays with `makePlay()`.
  Use mid-month, mid-day timestamps so local-time bucketing is stable. Component tests are
  `*.test.tsx` next to the component, start with `// @vitest-environment jsdom` and call
  `afterEach(cleanup)`. jsdom has no layout, so charts fall back to a 640 px width there.
- **Performance:** extended histories can reach 500k+ plays. Compute in one pass with Maps
  (`lib/aggregate.ts`), avoid per-play `Intl` calls, and memoize on the filtered array (`StatCard`
  already does). Measured with 510k plays (306 MB of JSON, production build, Firefox): loads in
  3.6 s with the page frozen at most 0.36 s, reloads from IndexedDB in 2.2 s, 13 MB stored.
  Stats still compute on the main thread; move them to the worker if that ever becomes noticeable.

### Chart and design conventions

These follow the dataviz guidelines used to build the first cards. When writing chart code,
load the `dataviz` skill.

- **Pick the form by the job.** Headline numbers → stat tiles. Top-N → ranked horizontal bars,
  largest first. Trend over time → columns or a single line/area; a *rate* over time is always
  a line (`form="line"`). Several ratios, each against its own whole → meter list.
  Hour × weekday → heatmap. Part-to-whole → bars, never pies or donuts.
- **Color by role, via tokens only** (`src/styles/theme.css`).
  - Single series uses `--accent`.
  - Magnitude uses the sequential blue ramp `--seq-100…700`.
  - A meter's unfilled track is `--meter-track`, a lighter step of the accent's ramp (light:
    `seq-100`; dark: `seq-700`, receding into the surface).
  - Categorical `--series-1…8` only when the series *are* the subject, always in fixed order and
    assigned by entity, never by rank. A 9th series folds into "Other" (`--series-other`).
  - Status colors are reserved for state and always paired with an icon and label.
- **No dual axes.** Two measures of different scale get two charts.
- **Heavy-tailed magnitudes** (the calendar's hours per day) top the colour scale at the 95th
  percentile, so one marathon day doesn't wash out the rest; the footnote says where it tops out.
- **Marks:**
  - Bars ≤ 24 px thick, square at the baseline, 4 px rounded data-end.
  - Lines 2 px.
  - Hairline, recessive gridlines.
- **Labels:** one number at a bar's tip. Text uses the text colors, never the series color.
- **Interaction:** every chart has a hover *and* keyboard-focus tooltip, with the value first
  and the label second. Nothing is visible *only* in a tooltip: each value is also printed on
  the chart or in its table view.
- **Check both light and dark.** Dark values are chosen per token, not inverted automatically.

## 5. Recipes

### Add a stat

1. `src/stats/<name>/compute.ts`: a pure function, plus `compute.test.ts`.
2. `src/stats/<name>/index.tsx`: wire it up with `defineStat`. Put the View in its own
   `View.tsx` if it grows beyond a few lines.
3. Add one line to `STATS` in `src/stats/registry.ts`. Its position in the list is its
   position on the dashboard.

```ts
// src/stats/nightOwl/compute.ts
import type { Play } from '@/core/types';
import { localHour } from '@/lib/time';

export interface NightOwlResult { nightMs: number; share: number }

export function computeNightOwl(plays: readonly Play[]): NightOwlResult {
  let night = 0;
  let total = 0;
  for (const p of plays) {
    total += p.msPlayed;
    if (localHour(p.localTime) < 5) night += p.msPlayed;
  }
  return { nightMs: night, share: total > 0 ? night / total : 0 };
}
```

```tsx
// src/stats/nightOwl/index.tsx
import { KpiRow, StatTile } from '@/charts/StatTile';
import { formatDuration, formatPercent } from '@/lib/format';
import { defineStat } from '../types';
import { computeNightOwl } from './compute';

export const nightOwl = defineStat({
  id: 'night-owl',
  title: 'Night owl',
  description: 'Listening between midnight and 5 am',
  compute: (plays) => computeNightOwl(plays),
  isEmpty: (r) => r.nightMs === 0,
  View: ({ result }) => (
    <KpiRow>
      <StatTile
        label="Night listening"
        value={formatDuration(result.nightMs)}
        sub={`${formatPercent(result.share)} of all listening`}
      />
    </KpiRow>
  ),
});
```

```ts
// src/stats/registry.ts
export const STATS = [summary, nightOwl, topBy('artist'), …];
```

### Add a top-N list for a new grouping

`topBy(dimensionId)` builds a complete ranked card for any dimension in `core/dimensions.ts`.
`platform` and `country` already exist as dimensions, so `topBy('platform')` in the registry is
all it takes. For a brand-new grouping (say, "hour of day"), add an entry to `DIMENSIONS` with
`key` and `display`, then `topBy('yourDimension')`.

### Add an input format

1. Add the id to `FormatId` in `core/types.ts`.
2. Create `src/ingest/formats/<name>.ts` implementing `FormatAdapter`: `matches()` must be cheap;
   `normalize()` returns a `Play` or `null`. Use the readers in `fields.ts`. Never copy personal fields.
3. Add it to `FORMATS` in `src/ingest/formats/index.ts`. Order matters: more specific formats go first.
4. Write a test with two or three raw records, including one that should be dropped.

### Add a capability

Add a key and label to `CAPABILITIES` in `core/types.ts` and a detector to `DETECTORS` in
`core/capabilities.ts` (TypeScript flags a missing detector). Stats can then list it in `requires`.

### Add a filter

Extend `Filters` and `applyFilters()` in `core/filters.ts`, then add a control to
`app/FilterBar.tsx`. Every stat picks it up automatically.

### Add a chart primitive

Create `src/charts/<Name>.tsx` with data-only props (no `Play`), styled with tokens in its own
section of `app.css`. It needs a hover *and* keyboard tooltip (reuse `.tooltip` +
`.tooltip--anchored`), an accessible label, a screen-reader live region for the focused value,
and the stat using it needs a table view. Use HTML/CSS where it can do the job (bars, grids)
and SVG for lines and areas (`TimeSeries.tsx` shows the pattern, including measuring the width
with a ResizeObserver). Add a jsdom test for the keyboard path.

### Add a setting

1. Add the field to `Settings` (`core/settings.ts`, read by stats through `ctx.settings`) or to
   `Preferences` (`core/preferences.ts`) for things outside stats, with a default.
2. Validate it in `parsePreferences` and add a test in `preferences.test.ts`.
3. Add a control to `app/SettingsPanel.tsx`, and a test in `SettingsPanel.test.tsx`.

### Add a field to Play

1. Add it to `Play` in `core/types.ts` and set it in the adapter(s).
2. List it in `NORMALIZED_FIELDS` in `core/packedPlays.ts`: the type checker refuses to build
   until you do, so saved data and the worker hand-off never silently drop it.
3. Older saved data simply lacks the column and reads it as undefined until the files are
   loaded again.

## 6. Stats catalog

✅ done · 🔜 next phase · ⏳ later

| Stat | Module | Form | Needs | Status |
|---|---|---|---|---|
| Overview: listening time, streams, unique artists and tracks, podcast time, active days | `summary` | KPI row of stat tiles | none | ✅ |
| Top artists | `topBy('artist')` | Ranked bars | music | ✅ |
| Top tracks | `topBy('track')` | Ranked bars | music | ✅ |
| Top albums | `topBy('album')` | Ranked bars | album (extended only) | ✅ |
| Top podcasts / episodes | `topBy('show')`, `topBy('episode')` | Ranked bars | podcast (card hidden if none) | ✅ |
| Listening over time, day/week/month (auto-picked, switchable) | `overTime` | Columns ≤ 60 periods, else line + wash; busiest period and average as text | none | ✅ |
| When you listen: hour × weekday | `heatmap` | Heatmap, 7-step sequential ramp; busiest hour as text | none | ✅ |
| Longest and latest streak, longest break, share of days | `streaks` | Stat tiles with date ranges | none | ✅ |
| Listening calendar: every day of a year | `calendar` | GitHub-style day grid, 7-step ramp topped at the 95th percentile; year switch | none | ✅ |
| When each top artist was first played | `firstPlays` | Dot (first stream) + line (to last) on a time axis | music | ✅ |
| Skip rate, overall and per day/week/month (auto-picked, switchable) | `skipRate` | Stat tile + line, gaps where nothing was played | skipped | ✅ |
| Listening modes: shuffle, offline, private session (share of listening time) | `playModes` | Meter list | shuffle (offline, incognito rows when present) | ✅ |
| Platform split | `topBy('platform')` | Ranked bars | platform | ✅ |
| How plays end (`reason_end`), in plain language | `reasons` | Ranked bars, by plays | reason | ✅ |
| Countries (where you listened) | `topBy('country')` | Ranked bars | country | ✅ |

Everything without a "Needs" beyond music/podcast also works with the account-data export, but
only for the last year it covers.

## 7. Roadmap

### Phase 0: Foundation ✅

- [x] Vite + React + TypeScript + Vitest, scripts, `.gitignore` that keeps personal data out of git
- [x] Normalized `Play` model and capability detection
- [x] Adapters: extended, account-data music, account-data podcasts; platform normalization
- [x] Ingest pipeline: format detection, dedupe, extended/basic overlap, per-file load report
- [x] Global filters: period (all, last 12 months of data, each year) and content kinds
- [x] Stat registry; card shell with capability gate, error boundary and empty state
- [x] Stats: overview, top artists / tracks / albums / podcasts / episodes
- [x] Design tokens (light + dark), `StatTile`, `RankedBars`
- [x] Deterministic sample data (`?sample`, `npm run sample`) with a home country and trips abroad
- [x] Local time per play from `conn_country` (DST-aware, cached), viewer's zone as fallback
- [x] Country filter ("what did I listen to in Italy?") and a toggle for the 30 s count threshold
- [x] 48 tests

### Phase 1: Time and habits ✅

- [x] `charts/TimeSeries`: columns or line + wash, tooltip, hairline grid, round ticks (Recharts then; plain SVG since Phase 3)
- [x] Table-view toggle on chart cards (accessible twin of every chart, top lists included)
- [x] Listening over time with day/week/month switch (auto: days for a trip, weeks for a year, months beyond)
- [x] `charts/Heatmap`: CSS grid, sequential ramp (flipped anchor in dark), tooltip, arrow keys, scale legend
- [x] Hour × weekday heatmap; long plays spread over the hours they span
- [x] Streaks: longest, latest, longest break, share of days with listening (local days, 30 s rule)
- [x] First plays: when each top artist was first played (`charts/SpanTimeline`)
- [x] Custom date range in the period filter; with a country selected it starts on that visit's dates
- [x] 84 tests

### Phase 2: Extended-only insights ✅

- [x] Skip rate, overall and over time (Day/Week/Month like "Listening over time"; periods
      without plays are gaps, not 0%)
- [x] Shuffle share, with offline and private-session share in the same card (`charts/MeterList`)
- [x] Platform split
- [x] `reason_end` breakdown; offline and incognito share; countries
- [x] `TimeSeries`: `null` values leave a gap; `form="line"` for rates
- [x] `incognito` capability; the sample has a private-session week
- [x] 163 tests

### Phase 3: Quality and scale ✅

- [x] Accept `my_spotify_data.zip` directly (`fflate`), picking files by `FormatAdapter.filePattern`;
      the other entries are never decompressed
- [x] Read + ingest in a Web Worker with a progress bar ("Reading X · 3 of 12"); 510k plays
      load in 3.6 s with the page frozen at most 0.36 s
- [x] Normalized plays kept in IndexedDB between visits (packed columns, ~13 MB for 510k plays),
      "Forget my data" removes the database entirely
- [x] Settings panel: count threshold (0–120 s), top-N size (5–50)
- [x] Time-zone options: "where played" (default) or "my time zone", plus a zone picker for each
      multi-zone country in the data (US → Los Angeles…). Changing them reruns only `buildDataset`
- [x] Theme: System / Light / Dark, applied before first paint
- [x] Bundle size: Recharts replaced with a plain-SVG `TimeSeries`; JS 715 → 286 KB (91 KB gzipped)
- [x] Calendar heatmap (GitHub-style, one cell per day, year switch) under the streaks
- [x] Component tests (Testing Library + jsdom): card shell, filter bar, settings panel,
      time series, heatmap
- [x] 142 tests

### Ideas / backlog

- Drill-down: click an artist to open its page (timeline, top tracks, first and last play)
- Year in review: a Wrapped-style page per year
- Trip view: pick a country and get a page for that trip (dates, top tracks, listening by day)
- Listening sessions (split on gaps > 30 min): length, count, time of day
- Compare two periods side by side
- Export a card as PNG
- More services via new adapters: Last.fm scrobbles, Apple Music, YouTube Music
- Deploy as a static site (GitHub Pages, Netlify). It's fully client-side already
- Linting (ESLint or Biome) once there is more than one contributor
- Compute stats in the worker too, if the main thread ever feels slow on huge histories

## 8. Decisions

Settled with the project owner. Revisit only if they change their mind.

| Topic | Decision |
|---|---|
| Time zone | Bucket each play in the local time **where it was played** (from `conn_country`), so night listening and trips are right. Fallback: the viewer's zone. |
| Location | Filtering by connection country is a first-class filter ("what did I listen to in Italy"). |
| Count threshold | 30 s by default (Spotify's rule), with a filter-bar toggle to count every play. |
| Podcasts | Included in totals by default; the Include checkboxes turn them on and off. |
| Discovery rate | Not wanted; dropped from the ideas list. |
| Saved data | Loaded files are saved automatically, in this browser only (IndexedDB), as normalized plays. "Forget my data" in the header and in Settings. The sample is never saved. |
| Charts | No chart library: every chart is our own SVG or HTML/CSS (smaller, and one look throughout). |

### Still open

- **Hosting:** stay local (`npm run dev`), or publish as a static site?
