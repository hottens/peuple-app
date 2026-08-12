import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useColorScheme } from 'react-native'

import { loadAccentId, loadThemeMode, saveAccentId, saveThemeMode, type ThemeMode } from './preferences'
import { buildTheme, type AccentId, type Theme } from './tokens'

interface ThemeContextValue {
  theme: Theme
  scheme: 'light' | 'dark'
  mode: ThemeMode
  setMode: (mode: ThemeMode) => void
  accentId: AccentId
  setAccentId: (accentId: AccentId) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme()
  // Defaults ('system' / 'navy') match today's fixed behavior exactly, so
  // there's no flash-of-wrong-theme while the persisted choice loads.
  const [mode, setModeState] = useState<ThemeMode>('system')
  const [accentId, setAccentIdState] = useState<AccentId>('navy')

  useEffect(() => {
    loadThemeMode().then(setModeState)
    loadAccentId().then(setAccentIdState)
  }, [])

  function setMode(next: ThemeMode) {
    setModeState(next)
    saveThemeMode(next).catch(() => {})
  }

  function setAccentId(next: AccentId) {
    setAccentIdState(next)
    saveAccentId(next).catch(() => {})
  }

  const scheme: 'light' | 'dark' = mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode
  const theme = useMemo(() => buildTheme(scheme, accentId), [scheme, accentId])

  const value = useMemo(
    () => ({ theme, scheme, mode, setMode, accentId, setAccentId }),
    [theme, scheme, mode, accentId]
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useThemeContext(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useThemeContext must be used within a ThemeProvider')
  return ctx
}
