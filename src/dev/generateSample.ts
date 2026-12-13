import type { RawRecord } from '@/ingest/formats';

/**
 * Deterministic fake data in Spotify's EXTENDED export format (raw records, exactly the
 * shape Spotify ships), so it exercises the real ingest path. Used by the "Try with sample
 * data" button and by `npm run sample`. No imports with runtime effects: Node runs this
 * file directly via type stripping.
 */
export interface SampleOptions {
  seed?: number;
  /** First day, "YYYY-MM-DD" (UTC). */
  start?: string;
  /** Last day, inclusive. */
  end?: string;
}

const ADJECTIVES = ['Velvet', 'Neon', 'Paper', 'Midnight', 'Glass', 'Golden', 'Northern', 'Quiet', 'Electric', 'Wild', 'Silver', 'Hollow', 'Crimson', 'Lunar', 'Static', 'Faded'];
const NOUNS = ['Harbor', 'Lights', 'Foxes', 'Parade', 'Machines', 'Rivers', 'Echo', 'Season', 'Signals', 'Gardens', 'Cassettes', 'Satellites', 'Wolves', 'Avenue', 'Tide', 'Fjords'];
const WORDS = ['Afterglow', 'Run', 'Summer', 'Ghosts', 'Static', 'Home', 'Drive', 'Weightless', 'Paper', 'Planes', 'Northern', 'Lights', 'Slow', 'Motion', 'Gold', 'Rain', 'Heartbeat', 'Island', 'Tonight', 'Fever', 'Mirror', 'Coast', 'Signal', 'Bloom'];
const SHOWS = ['The Long Listen', 'Signal & Noise', 'Morning Brief'];
const PLATFORMS: [string, number][] = [['ios', 45], ['android', 10], ['windows', 20], ['web_player', 10], ['osx', 10], ['Partner sonos_one', 5]];
/** Home country, and trips abroad (first and last day, UTC). Offsets are rough standard time, ignoring DST. */
const HOME = { country: 'NO', utcOffsetHours: 1 };
const TRIPS = [
  { country: 'US', utcOffsetHours: -5, from: '2024-10-01', to: '2024-10-10' },
  { country: 'IT', utcOffsetHours: 1, from: '2025-07-10', to: '2025-07-17' },
  { country: 'ES', utcOffsetHours: 1, from: '2026-04-02', to: '2026-04-08' },
];
/** A week of private sessions (UTC days), so the private-session share isn't always 0%. */
const PRIVATE_WEEK = { from: '2025-02-10', to: '2025-02-16' };
/** Relative listening intensity per LOCAL hour of day, 0-23. */
const HOUR_WEIGHTS = [1, 0.5, 0.3, 0.2, 0.2, 0.4, 1.5, 4, 6, 4, 3, 3, 4, 3, 3, 4, 5, 7, 6, 6, 7, 6, 4, 2];

const DAY_MS = 86_400_000;

export function generateSampleExtended(options: SampleOptions = {}): RawRecord[] {
  const { seed = 42, start = '2024-01-01', end = '2026-11-30' } = options;
  const rand = mulberry32(seed);
  const pick = <T,>(items: readonly T[]): T => items[Math.floor(rand() * items.length)]!;
  const weighted = <T,>(items: readonly [T, number][]): T => {
    const total = items.reduce((s, [, w]) => s + w, 0);
    let r = rand() * total;
    for (const [item, w] of items) if ((r -= w) <= 0) return item;
    return items[items.length - 1]![0];
  };
  const id = () => Array.from({ length: 22 }, () => pick(BASE62)).join('');

  const startMs = Date.parse(`${start}T00:00:00Z`);
  const endMs = Date.parse(`${end}T00:00:00Z`);
  const span = endMs - startMs;

  // Artists with Zipf-like popularity. The top three are there from day one; the rest get
  // "discovered" over time, so first-play dates are interesting.
  const names = new Set<string>();
  while (names.size < 50) names.add(rand() < 0.3 ? `The ${pick(ADJECTIVES)} ${pick(NOUNS)}` : `${pick(ADJECTIVES)} ${pick(NOUNS)}`);
  const artists = [...names].map((name, rank) => ({
    name,
    weight: 1 / (rank + 1) ** 1.1,
    since: rank < 3 ? startMs : startMs + rand() * span * 0.7,
    albums: Array.from({ length: 1 + Math.floor(rand() * 3) }, () => ({
      name: `${pick(WORDS)} ${pick(WORDS)}`,
      tracks: Array.from({ length: 6 + Math.floor(rand() * 7) }, () => ({
        name: rand() < 0.4 ? pick(WORDS) : `${pick(WORDS)} ${pick(WORDS)}`,
        uri: `spotify:track:${id()}`,
        durationMs: 150_000 + Math.floor(rand() * 170_000),
      })),
    })),
  }));
  const episodes = SHOWS.map((show) => ({
    show,
    list: Array.from({ length: 60 }, (_, i) => ({ name: `Episode ${i + 1}: ${pick(WORDS)} ${pick(WORDS)}`, uri: `spotify:episode:${id()}` })),
  }));
  const hourChoices = HOUR_WEIGHTS.map((w, h) => [h, w] as [number, number]);

  // A two-week break somewhere in the middle, to break streaks.
  const breakStart = startMs + Math.floor((span * 0.55) / DAY_MS) * DAY_MS;
  const breakEnd = breakStart + 14 * DAY_MS;

  const records: RawRecord[] = [];
  for (let day = startMs; day <= endMs; day += DAY_MS) {
    if ((day >= breakStart && day < breakEnd) || rand() < 0.04) continue;
    const weekday = new Date(day).getUTCDay();
    const iso = new Date(day).toISOString().slice(0, 10);
    const place = TRIPS.find((t) => iso >= t.from && iso <= t.to) ?? HOME;
    const incognito = iso >= PRIVATE_WEEK.from && iso <= PRIVATE_WEEK.to;
    const toUtc = (localHourFloat: number) => day + (localHourFloat - place.utcOffsetHours) * 3_600_000;
    const mean = weekday === 0 || weekday === 6 ? 40 : 28;
    const count = Math.max(0, Math.round(mean * (0.5 + rand())));
    const available = artists.filter((a) => a.since <= day);
    const artistChoices = available.map((a) => [a, a.weight] as [typeof a, number]);

    for (let i = 0; i < count; i++) {
      const ts = Math.floor(toUtc(weighted(hourChoices) + rand()));
      const base = {
        ts: new Date(ts).toISOString().replace(/\.\d{3}Z$/, 'Z'),
        username: 'sample_user',
        platform: weighted(PLATFORMS),
        conn_country: place.country,
        ip_addr: '0.0.0.0',
        offline: rand() < 0.03,
        offline_timestamp: null,
        incognito_mode: incognito,
      };

      if (rand() < 0.005) {
        // Metadata-less record, as real exports contain; ingest should drop it.
        records.push({ ...base, ms_played: 0, master_metadata_track_name: null, master_metadata_album_artist_name: null, master_metadata_album_album_name: null, spotify_track_uri: null, episode_name: null, episode_show_name: null, spotify_episode_uri: null, reason_start: 'unknown', reason_end: 'unknown', shuffle: false, skipped: false });
        continue;
      }

      const artist = weighted(artistChoices);
      const album = pick(artist.albums);
      const track = pick(album.tracks);
      const skipped = rand() < 0.18;
      const partial = !skipped && rand() < 0.1;
      records.push({
        ...base,
        ms_played: skipped ? 3_000 + Math.floor(rand() * 37_000) : partial ? Math.floor(track.durationMs * rand()) : track.durationMs,
        master_metadata_track_name: track.name,
        master_metadata_album_artist_name: artist.name,
        master_metadata_album_album_name: album.name,
        spotify_track_uri: track.uri,
        episode_name: null,
        episode_show_name: null,
        spotify_episode_uri: null,
        reason_start: weighted([['trackdone', 60], ['clickrow', 20], ['fwdbtn', 15], ['playbtn', 5]]),
        reason_end: skipped ? 'fwdbtn' : partial ? 'endplay' : 'trackdone',
        shuffle: rand() < 0.35,
        skipped,
      });
    }

    if (rand() < 0.15) {
      const show = pick(episodes);
      const episode = pick(show.list);
      records.push({
        ts: new Date(Math.floor(toUtc(7 + rand() * 2))).toISOString().replace(/\.\d{3}Z$/, 'Z'),
        username: 'sample_user',
        platform: 'ios',
        ms_played: 1_200_000 + Math.floor(rand() * 2_400_000),
        conn_country: place.country,
        ip_addr: '0.0.0.0',
        master_metadata_track_name: null,
        master_metadata_album_artist_name: null,
        master_metadata_album_album_name: null,
        spotify_track_uri: null,
        episode_name: episode.name,
        episode_show_name: show.show,
        spotify_episode_uri: episode.uri,
        reason_start: 'clickrow',
        reason_end: 'endplay',
        shuffle: false,
        skipped: false,
        offline: false,
        offline_timestamp: null,
        incognito_mode: incognito,
      });
    }
  }
  return records.sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
}

const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'.split('');

/** Small seeded PRNG: same seed, same data. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}
