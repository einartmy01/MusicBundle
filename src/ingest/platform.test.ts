import { describe, expect, it } from 'vitest';
import { platformFamily } from './platform';

describe('platformFamily', () => {
  it.each([
    ['android', 'Android'],
    ['Android OS 9 API 28 (samsung, SM-G960F)', 'Android'],
    ['ios', 'iOS'],
    ['iOS 14.4 (iPhone12,1)', 'iOS'],
    ['web_player windows 10;chrome 88.0.4324.182;desktop', 'Web'],
    ['Windows 10 (10.0.19041; x64)', 'Windows'],
    ['OS X 10.15.7 [x86 8]', 'macOS'],
    ['osx', 'macOS'],
    ['linux', 'Linux'],
    ['Partner sonos_one', 'Speakers, TV & other'],
    ['something new', 'Other'],
  ])('%s -> %s', (raw, family) => {
    expect(platformFamily(raw)).toBe(family);
  });
});
