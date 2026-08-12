import { useThemeContext } from './ThemeProvider'
import type { Theme } from './tokens'

export { spacing, radius, shadow, type, palette, accentPalettes, type AccentId } from './tokens'
export { spring, duration, PRESS_SCALE, PRESS_SCALE_SUBTLE, HOLD_GROW_SCALE } from './motion'
export { ThemeProvider } from './ThemeProvider'
export type { ThemeMode } from './preferences'
export type { Theme }

export function useTheme(): Theme {
  return useThemeContext().theme
}

export function useThemeMode() {
  const { mode, setMode, accentId, setAccentId, scheme } = useThemeContext()
  return { mode, setMode, accentId, setAccentId, scheme }
}
