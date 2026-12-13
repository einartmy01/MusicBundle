# MusicBundle

A local dashboard for your Spotify listening history: listening time, top artists, tracks and
albums, when you listen, streaks, a day-by-day calendar and more. Everything runs in your
browser; your files are never uploaded.

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:5173 and drop in `my_spotify_data.zip` (or the JSON files inside it), or
open http://localhost:5173/?sample to explore with generated data.

Your plays are saved in this browser, so they are there next time. **Forget my data** (header or
Settings) removes them. Settings also has the count threshold, top-list length, time zones and theme.

## Getting your data

Request it from the privacy settings of your Spotify account.

- **Extended streaming history** (`Streaming_History_Audio_*.json`): your whole history, and the
  richest stats (albums, skips, shuffle, devices). Recommended.
- **Account data** (`StreamingHistory_music_*.json`): only the last year, with artist, track and time.

You can drop the whole zip or several JSON files at once, and both kinds together; overlaps are
handled. From a zip, only the listening-history files are opened. Keep your files in `data/`,
which git ignores.

## More

- `PLAN.md`: architecture, how to add stats and formats, roadmap
- `npm run check`: typecheck + tests
