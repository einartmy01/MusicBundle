/**
 * Maps Spotify's platform strings to a small set of device families.
 * Older exports use long strings ("Android OS 9 API 28 (samsung, SM-G960F)",
 * "web_player windows 10;chrome 88", "Partner amazon_echo ..."); newer ones use
 * short ids ("android", "ios", "osx", "web_player"). Order matters: first match wins.
 */
const RULES: [RegExp, string][] = [
  [/web[_ ]?player/i, 'Web'],
  [/android/i, 'Android'],
  [/^ios\b|iphone|ipad|ipod/i, 'iOS'],
  [/windows/i, 'Windows'],
  [/\bos ?x\b|macos|mac os/i, 'macOS'],
  [/linux/i, 'Linux'],
  [/partner|cast|sonos|echo|alexa|speaker|playstation|xbox|tvos|smart ?tv|carplay/i, 'Speakers, TV & other'],
];

export function platformFamily(raw: string): string {
  for (const [pattern, family] of RULES) {
    if (pattern.test(raw)) return family;
  }
  return 'Other';
}
