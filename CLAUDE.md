# MusicBundle: working notes for Claude

Read `PLAN.md` first: it holds the plan, the architecture, the extension recipes and the roadmap.
When you land something, tick its roadmap box and update the stats catalog there.

## Commands

- `npm run dev`: dev server; open http://localhost:5173/?sample to start with generated data
  (without `?sample` it restores whatever was loaded last time from IndexedDB)
- `npm run check`: typecheck + tests. Run it before calling work done
- `npm run build`: production build
- `npm run sample`: write a fake extended export to `data/sample/`

## Rules

- `src/core`, `src/lib`, `src/ingest` and every `src/stats/*/compute.ts` stay pure: no React, no DOM. Each gets tests.
- Extend through the registries: new stat → folder in `src/stats/` + one line in `registry.ts`;
  new grouping → `DIMENSIONS` + `topBy()`; new input format → adapter + `FORMATS`.
- Stat views draw only through primitives in `src/charts/` (plain SVG and HTML/CSS; no chart library).
- Colors only through the CSS tokens in `src/styles/theme.css`. Load the `dataviz` skill before chart work.
- Formatting only through `src/lib/format.ts`; calendar bucketing only through `src/lib/time.ts`,
  always with `play.localTime` (wall clock where played), never `play.endTime`.
  Format dates derived from `localTime` with the `formatLocal*` functions only.
- Every chart gets a table view: a pure `table.ts` next to the stat + `table: true` (see PLAN.md, Conventions).
- Reading, unzipping, parsing, saving and `buildDataset` run in the ingest worker (`src/worker/`).
  App code imports only types from `src/ingest`, so that code stays out of the page bundle.
- New `Play` field → also list it in `NORMALIZED_FIELDS` (`src/core/packedPlays.ts`); the type checker insists.
- Component tests are `*.test.tsx`, start with `// @vitest-environment jsdom` and call `afterEach(cleanup)`.
- Never commit `data/` or real exports, and never copy username / IP / user-agent fields into `Play`.
- This machine's Node has no built-in TypeScript stripping: run TS scripts with `tsx`.
