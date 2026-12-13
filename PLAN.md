# MusicBundle: plan and architecture

> This document changes as the project grows. When something lands, tick it in the [roadmap](#7-roadmap)
> and update the [stats catalog](#6-stats-catalog). The code is the source of truth for details;
> this file explains the overall structure and the reasons behind it.

## 1. Goal

A dashboard that turns Spotify listening-history exports (JSON) into stats and charts: how much
you listen, to what, when, and how. It runs entirely in the browser. Files are read locally and
never uploaded.

**Principles**

1. **Normalize early.** Every input format becomes one `Play` type at the ingest boundary.
   Nothing after ingest knows or cares which export a play came from.
2. **Pure core, thin UI.** Parsing, filtering and stat computation are plain TypeScript
   functions (no React, no DOM). They are unit-testable, and they can move into a Web Worker
   unchanged.
3. **Registries, not wiring.** Input formats, grouping dimensions and dashboard stats are each a
   list in one file. Adding one means one new file plus one line in that list.
4. **Capability-gated.** Each stat declares the data it needs (`album`, `skipped`, `platform`…).
   If the loaded files lack it, the card says what's missing instead of showing wrong numbers.
5. **Private by default.** Personal fields (username, IP address, user agent) are dropped during
   normalization. Real exports belong in the gitignored `data/` folder.

## 2. Stack and commands

| Concern | Choice | Notes |
|---|---|---|
| Build / dev server | Vite 8 | Instant reload, no config for TS/JSX |
| UI | React 19 + TypeScript 7 (strict) | Path alias `@/` → `src/` |
| Tests | Vitest 5 | Node environment, `TZ=UTC` pinned in `vite.config.ts` |
| Charts | Own primitives in `src/charts/`; Recharts 3 installed for time series | Stats never import a chart library directly, so it can be swapped out |
| Styling | Plain CSS + design tokens in `src/styles/theme.css` | Light and dark mode from one token set |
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
  Countries spanning several zones use their most populous one (US → New York, RU → Moscow).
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

## 4. Architecture

### Data flow

```
 File[] ─readFiles()─► RawSource[] ─ingestSource()─► IngestedSource[] ─buildDataset()─► Dataset
 browser only          {name, data}  detect format     {report, plays}   dedupe, resolve     {plays, capabilities,
                                     normalize, add                      overlap, sort,       range, years, countries,
                                     local time → Play                   capabilities         files, notes}
                                                                                                   │
                                                                                                    │
     Filters (period, country, content kinds, 30 s toggle) ── applyFilters() ◄────────────────┘
                                                                         │  filtered Play[]
                                                                         ▼
                       STATS registry ──► StatCard ──► compute(plays, ctx) ──► View(result)
                                          capability gate · error boundary · empty state
```

Raw JSON is discarded once each file is normalized (`useDataset` keeps only `IngestedSource[]`),
so memory holds plays rather than raw records, and adding files later is cheap.

### Layers and the dependency rule

```
lib      ◄── core ◄── ingest
  ▲          ▲
  │          │
charts ◄── stats ◄── app
```

- **`lib/`, `core/`, `ingest/` and every `stats/*/compute.ts` are pure TypeScript.** No React, no DOM.
- Only `app/`, `charts/` and `stats/*/View.tsx` / `index.tsx` render.
- `stats/*` never import Recharts or other chart libraries directly; they go through `charts/`.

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
    │   └── settings.ts        count threshold (30 s), top-N size
    ├── lib/                 generic helpers
    │   ├── aggregate.ts       one-pass groupBy, topN
    │   ├── format.ts          ALL number/duration/date formatting
    │   ├── time.ts            ALL calendar bucketing (takes Play.localTime)
    │   ├── timezone.ts        UTC → local time where played, cached offsets
    │   └── countryTimeZones.ts  country → IANA zone (generated)
    ├── ingest/              raw JSON → Dataset
    │   ├── formats/
    │   │   ├── types.ts         FormatAdapter interface
    │   │   ├── index.ts         FORMATS registry
    │   │   ├── fields.ts        safe readers for untrusted JSON
    │   │   ├── spotifyExtended.ts
    │   │   └── spotifyBasic.ts  music + podcast adapters
    │   ├── platform.ts        platform string → device family
    │   ├── ingest.ts          ingestSource() (+ local time), buildDataset(), dedupe, overlap
    │   └── readFiles.ts       browser File → RawSource
    ├── stats/               one folder per dashboard stat
    │   ├── types.ts           StatModule, StatContext, defineStat()
    │   ├── registry.ts        STATS: the dashboard, in order
    │   ├── tables.test.ts     table views match their charts
    │   ├── summary/           compute.ts · compute.test.ts · View.tsx · index.ts
    │   ├── overTime/          per day / week / month, + table.ts (table view)
    │   ├── heatmap/           hour × weekday, + table.ts
    │   ├── streaks/           longest, latest, longest break
    │   ├── firstPlays/        when each top artist was first played, + table.ts
    │   └── topBy/             factory: top N of any dimension, + table.ts
    ├── charts/              visual primitives used by stat Views (no Play, plain data in)
    │   ├── StatTile.tsx       KpiRow + StatTile
    │   ├── RankedBars.tsx     ranked horizontal bars with hover/focus tooltip
    │   ├── TimeSeries.tsx     the ONLY Recharts user: columns ≤ 60 points, else line + wash
    │   ├── Heatmap.tsx        CSS-grid heatmap, --heat-* ramp, arrow-key navigation, legend
    │   ├── SpanTimeline.tsx   dot + line per row on a shared time axis
    │   ├── DataTable.tsx      table view (TableData), the accessible twin of each chart
    │   ├── SegmentedControl.tsx  a card's own view switch (Day / Week / Month)
    │   └── timeAxis.ts        time ticks (day → year), snapping, round value ticks
    ├── app/                 React shell
    │   ├── App.tsx            layout: header, filters, load report, dashboard grid
    │   ├── useDataset.ts      loaded data state (add files, sample, clear)
    │   ├── StatCard.tsx       card: capability gate, error boundary, empty state
    │   ├── FileDrop.tsx       empty state: drop zone, file picker, sample button
    │   ├── FilterBar.tsx      period, country, content kinds, 30 s count toggle
    │   ├── LoadReport.tsx     which files loaded, what was dropped
    │   └── ErrorBoundary.tsx
    ├── dev/
    │   └── generateSample.ts  deterministic fake extended export (seeded)
    ├── testing/
    │   └── makePlay.ts        test factory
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
```

### Conventions

- **Time:** `endTime` is the true instant (UTC); `localTime` is the wall clock where the play
  happened. Bucket by day, month, year, hour or weekday **only** through `lib/time.ts`, and
  always pass `play.localTime`. Only ingest converts time zones (`lib/timezone.ts`); stats never
  call `Intl` per play.
- **Time vs counts:** listening *time* sums every millisecond. *Counts* (streams, unique
  tracks/artists, play counts in tooltips) include only plays ≥ `settings.countThresholdMs`
  (30 s, Spotify's rule). The filter-bar toggle sets it to 0. Short plays always stay in the
  slice, so skip stats keep working with the toggle in either position.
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
  Use mid-month, mid-day timestamps so local-time bucketing is stable.
- **Performance:** extended histories can reach 500k+ plays. Compute in one pass with Maps
  (`lib/aggregate.ts`), avoid per-play `Intl` calls, and memoize on the filtered array (`StatCard` already does).

### Chart and design conventions

These follow the dataviz guidelines used to build the first cards. When writing chart code,
load the `dataviz` skill.

- **Pick the form by the job.** Headline numbers → stat tiles. Top-N → ranked horizontal bars,
  largest first. Trend over time → columns or a single line/area. Hour × weekday → heatmap.
  Part-to-whole → bars, never pies or donuts.
- **Color by role, via tokens only** (`src/styles/theme.css`).
  - Single series uses `--accent`.
  - Magnitude uses the sequential blue ramp `--seq-100…700`.
  - Categorical `--series-1…8` only when the series *are* the subject, always in fixed order and
    assigned by entity, never by rank. A 9th series folds into "Other" (`--series-other`).
  - Status colors are reserved for state and always paired with an icon and label.
- **No dual axes.** Two measures of different scale get two charts.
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
`.tooltip--anchored`), an accessible label, and the stat using it needs a table view.
Only `TimeSeries.tsx` imports Recharts; prefer plain HTML/CSS for anything simpler.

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
| When each top artist was first played | `firstPlays` | Dot (first stream) + line (to last) on a time axis | music | ✅ |
| Skip rate, overall and over time | `skipRate` | Stat tile + line | skipped | ⏳ Phase 2 |
| Shuffle use | `shuffle` | Meter / stat tile | shuffle | ⏳ Phase 2 |
| Platform split | `topBy('platform')` | Ranked bars | platform | ⏳ Phase 2 |
| How plays end (`reason_end`) | `reasons` | Ranked bars | reason | ⏳ Phase 2 |
| Countries (where you listened) | `topBy('country')` | Ranked bars | country | ⏳ Phase 2 |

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

- [x] `charts/TimeSeries`: Recharts wrapper (columns or line + wash, tooltip, hairline grid, round ticks)
- [x] Table-view toggle on chart cards (accessible twin of every chart, top lists included)
- [x] Listening over time with day/week/month switch (auto: days for a trip, weeks for a year, months beyond)
- [x] `charts/Heatmap`: CSS grid, sequential ramp (flipped anchor in dark), tooltip, arrow keys, scale legend
- [x] Hour × weekday heatmap; long plays spread over the hours they span
- [x] Streaks: longest, latest, longest break, share of days with listening (local days, 30 s rule)
- [x] First plays: when each top artist was first played (`charts/SpanTimeline`)
- [x] Custom date range in the period filter; with a country selected it starts on that visit's dates
- [x] 84 tests

### Phase 2: Extended-only insights

- [ ] Skip rate, overall and over time
- [ ] Shuffle share
- [ ] Platform split
- [ ] `reason_end` breakdown; offline and incognito share; countries

### Phase 3: Quality and scale

- [ ] Accept `my_spotify_data.zip` directly (e.g. `fflate`), picking files by `FormatAdapter.filePattern`
- [ ] Move read + ingest into a Web Worker with a progress indicator (500k+ plays)
- [ ] Keep normalized plays in IndexedDB between visits, with a "Forget my data" button
- [ ] Settings panel: count threshold value, top-N size
- [ ] Time-zone options: "where played" (default) or "my zone", and a zone override per
      multi-zone country (e.g. US → Los Angeles). Both only change `localize()` in ingest
- [ ] Theme toggle (tokens already support `<html data-theme>`)
- [ ] Bundle size: Recharts makes the JS ~210 KB gzipped (Vite warns >500 KB raw). Lazy-load
      `TimeSeries`, or replace it with plain SVG if it stays the only Recharts chart
- [ ] Calendar heatmap (GitHub-style, one cell per day) under the streaks
- [ ] Component tests (Testing Library + jsdom) for the card shell and filters
- [ ] Linting (ESLint or Biome) once there is more than one contributor

### Ideas / backlog

- Drill-down: click an artist to open its page (timeline, top tracks, first and last play)
- Year in review: a Wrapped-style page per year
- Trip view: pick a country and get a page for that trip (dates, top tracks, listening by day)
- Listening sessions (split on gaps > 30 min): length, count, time of day
- Compare two periods side by side
- Export a card as PNG
- More services via new adapters: Last.fm scrobbles, Apple Music, YouTube Music
- Deploy as a static site (GitHub Pages, Netlify). It's fully client-side already

## 8. Decisions

Settled with the project owner. Revisit only if they change their mind.

| Topic | Decision |
|---|---|
| Time zone | Bucket each play in the local time **where it was played** (from `conn_country`), so night listening and trips are right. Fallback: the viewer's zone. |
| Location | Filtering by connection country is a first-class filter ("what did I listen to in Italy"). |
| Count threshold | 30 s by default (Spotify's rule), with a filter-bar toggle to count every play. |
| Podcasts | Included in totals by default; the Include checkboxes turn them on and off. |
| Discovery rate | Not wanted; dropped from the ideas list. |

### Still open

- **Hosting:** stay local (`npm run dev`), or publish as a static site?
