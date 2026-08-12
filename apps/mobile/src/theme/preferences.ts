import * as SecureStore from 'expo-secure-store'

import type { AccentId } from './tokens'

// Not secret — reusing expo-secure-store here just because it's the one
// persistence primitive already in the app, not because these values need
// encryption. Stored locally per-device, not synced via the account log:
// appearance is a device preference, not identity data.
const MODE_KEY = 'peuple.theme.mode'
const ACCENT_KEY = 'peuple.theme.accent'

export type ThemeMode = 'system' | 'light' | 'dark'

const VALID_MODES: ThemeMode[] = ['system', 'light', 'dark']
const VALID_ACCENTS: AccentId[] = ['navy', 'teal', 'violet', 'plum', 'rose']

export async function loadThemeMode(): Promise<ThemeMode> {
  const value = await SecureStore.getItemAsync(MODE_KEY)
  return VALID_MODES.includes(value as ThemeMode) ? (value as ThemeMode) : 'system'
}

export async function saveThemeMode(mode: ThemeMode): Promise<void> {
  await SecureStore.setItemAsync(MODE_KEY, mode)
}

export async function loadAccentId(): Promise<AccentId> {
  const value = await SecureStore.getItemAsync(ACCENT_KEY)
  return VALID_ACCENTS.includes(value as AccentId) ? (value as AccentId) : 'navy'
}

export async function saveAccentId(accentId: AccentId): Promise<void> {
  await SecureStore.setItemAsync(ACCENT_KEY, accentId)
}
