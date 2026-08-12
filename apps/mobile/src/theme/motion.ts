// Shared motion presets. One place for every spring/timing curve so
// interactions feel like one system instead of ad-hoc per-screen tuning.

export const spring = {
  // press feedback — quick to react, quick to settle
  press: { damping: 20, stiffness: 500, mass: 0.5 },
  // general purpose UI motion — list entrances, badges, toggles
  base: { damping: 18, stiffness: 220 },
  // sheets, toasts, collapsing headers — a touch softer/slower
  gentle: { damping: 20, stiffness: 140 },
  // swipe actions snapping back (reply gesture, dismiss)
  snapBack: { damping: 22, stiffness: 300 }
} as const

export const duration = {
  fast: 150,
  base: 220,
  slow: 320
} as const

export const PRESS_SCALE = 0.96
export const PRESS_SCALE_SUBTLE = 0.98
export const HOLD_GROW_SCALE = 1.05
