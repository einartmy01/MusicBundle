import { useEffect, useState } from 'react';
import { DEFAULT_PREFERENCES, parsePreferences, type Preferences } from '@/core/preferences';

/** localStorage key; index.html reads the theme from it before first paint. Keep the two in sync. */
export const PREFERENCES_KEY = 'musicbundle:preferences';

/** The settings panel's state, kept in localStorage. Applies the theme to <html data-theme>. */
export function usePreferences() {
  const [preferences, setPreferences] = useState<Preferences>(load);

  useEffect(() => {
    try {
      localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
    } catch {
      // Storage blocked (some private modes): preferences just don't outlive the tab.
    }
  }, [preferences]);

  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = preferences.theme;
  }, [preferences.theme]);

  return [preferences, setPreferences] as const;
}

function load(): Preferences {
  try {
    return parsePreferences(JSON.parse(localStorage.getItem(PREFERENCES_KEY) ?? 'null'));
  } catch {
    return DEFAULT_PREFERENCES;
  }
}
