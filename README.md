# MusicBundle

A local dashboard for your Spotify listening history: listening time, top artists, tracks and
albums, and more to come. Everything runs in your browser; your files are never uploaded.

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:5173 and drop in your export files, or open
http://localhost:5173/?sample to explore with generated data.

## Getting your data

Request it from the privacy settings of your Spotify account.

- **Extended streaming history** (`Streaming_History_Audio_*.json`): your whole history, and the
  richest stats (albums, skips, shuffle, devices). Recommended.
- **Account data** (`StreamingHistory_music_*.json`): only the last year, with artist, track and time.

You can load several files at once, and both kinds together; overlaps are handled. Keep your
files in `data/`, which git ignores.

## More

- `PLAN.md`: architecture, how to add stats and formats, roadmap
- `npm run check`: typecheck + tests
