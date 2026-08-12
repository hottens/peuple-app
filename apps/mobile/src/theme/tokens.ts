// Peuple design tokens. One place for every color, size and type style.

export const palette = {
  // brand — navy is the primary accent, gold the second voice (badges,
  // unread counts). Navy differs by theme: plain navy barely shows up
  // against the near-black dark background, so dark mode uses a lifted
  // variant. Gold stays constant — its mid-lightness reads on both grounds.
  navy: '#1B2A4A',
  navyBright: '#5B7FE0',
  gold: '#D4A72C',
  rouge: '#E5484D',
  vert: '#30A46C',

  // neutrals
  ink: '#16161A',
  slate: '#5A5A66',
  mist: '#9B9BA7',
  fog: '#E4E4EA',
  paper: '#FAFAFC',
  white: '#FFFFFF',

  nightBg: '#101014',
  nightCard: '#1B1B21',
  nightBorder: '#2A2A33',
  nightText: '#F2F2F6',
  nightMuted: '#8E8E9A'
} as const

export interface Theme {
  bg: string
  card: string
  border: string
  /** hairline for separating full-bleed content — lighter than `border`, which stays for chrome (inputs, tab bar) */
  divider: string
  text: string
  muted: string
  accent: string
  accentText: string
  /** gold — the second accent voice: badges, unread counts, "subscribed" tags */
  accent2: string
  accent2Text: string
  danger: string
  success: string
  bubbleMe: string
  bubbleMeText: string
  bubbleThem: string
  bubbleThemText: string
}

// Neutral base per mode — everything that doesn't change with the user's
// accent choice (bg/card/text/dividers, plus gold/danger/success, which are
// fixed semantic colors, not selectable).
const lightBase = {
  bg: palette.paper,
  card: palette.white,
  border: palette.fog,
  divider: 'rgba(22, 22, 26, 0.08)',
  text: palette.ink,
  muted: palette.slate,
  accent2: palette.gold,
  accent2Text: palette.ink,
  danger: palette.rouge,
  success: palette.vert,
  bubbleThem: '#EEEEF3',
  bubbleThemText: palette.ink
}

const darkBase = {
  bg: palette.nightBg,
  card: palette.nightCard,
  border: palette.nightBorder,
  divider: 'rgba(242, 242, 246, 0.08)',
  text: palette.nightText,
  muted: palette.nightMuted,
  accent2: palette.gold,
  accent2Text: palette.ink,
  danger: palette.rouge,
  success: palette.vert,
  bubbleThem: palette.nightCard,
  bubbleThemText: palette.nightText
}

export type AccentId = 'navy' | 'teal' | 'violet' | 'plum' | 'rose'

// Each pair carries the same visual weight as the original navy/navyBright:
// light variant ~L21%/S50%, dark variant tuned per-hue so white text lands
// at the same ~3.8:1 contrast navyBright already ships at (equal HSL numbers
// don't give equal perceived brightness across hues — cyan in particular
// reads far lighter than blue at the same lightness, so each dark value was
// solved individually rather than reusing one flat L).
export const accentPalettes: Record<AccentId, { label: string; light: string; dark: string }> = {
  navy: { label: 'Navy', light: palette.navy, dark: palette.navyBright },
  teal: { label: 'Teal', light: '#1B504F', dark: '#1E928E' },
  violet: { label: 'Violet', light: '#2E1B50', dark: '#976CE1' },
  plum: { label: 'Plum', light: '#501B4F', dark: '#D83FD2' },
  rose: { label: 'Rose', light: '#501B30', dark: '#DB5289' }
}

export function buildTheme(mode: 'light' | 'dark', accentId: AccentId): Theme {
  const base = mode === 'light' ? lightBase : darkBase
  const accent = accentPalettes[accentId][mode]
  return {
    ...base,
    accent,
    accentText: palette.white,
    bubbleMe: accent,
    bubbleMeText: palette.white
  }
}

export const light: Theme = buildTheme('light', 'navy')
export const dark: Theme = buildTheme('dark', 'navy')

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 44
} as const

export const radius = {
  sm: 8,
  md: 14,
  lg: 22,
  full: 999,
  /** full-bleed media touching the screen edge — no rounding */
  media: 0
} as const

// Floating surfaces only (sheets, toasts, the FAB) — inline/full-bleed
// content stays flat and relies on space + `divider`, not shadow, for
// separation.
export const shadow = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 10
  }
} as const

export const type = {
  title: { fontSize: 32, fontWeight: '800' as const, letterSpacing: -0.6 },
  heading: { fontSize: 20, fontWeight: '600' as const },
  body: { fontSize: 16, fontWeight: '400' as const, lineHeight: 23 },
  label: { fontSize: 14, fontWeight: '600' as const },
  caption: { fontSize: 12, fontWeight: '400' as const }
} as const
