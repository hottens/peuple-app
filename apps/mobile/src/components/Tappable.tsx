// Every tappable surface in the app routes through here so press feedback
// (and, where it makes sense, long-press) feels like one consistent
// material instead of each screen inventing its own opacity fade.
import * as Haptics from 'expo-haptics'
import { forwardRef } from 'react'
import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring
} from 'react-native-reanimated'

import { HOLD_GROW_SCALE, PRESS_SCALE_SUBTLE, spring } from '../theme/motion'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

export interface TappableProps extends Omit<PressableProps, 'style'> {
  /** scale factor while pressed down — smaller = punchier. Default suits rows/cards. */
  scaleTo?: number
  /** light haptic tick on press-in — reserve for meaningful taps, not every row */
  haptic?: boolean
  /** brief grow-then-settle on long-press — signals "something happened" before a menu/sheet appears */
  growOnHold?: boolean
  style?: StyleProp<ViewStyle>
  disabled?: boolean
}

export const Tappable = forwardRef<any, TappableProps>(function Tappable(
  { scaleTo = PRESS_SCALE_SUBTLE, haptic = false, growOnHold = false, style, disabled, onPressIn, onPressOut, onLongPress, ...rest },
  ref
) {
  const scale = useSharedValue(1)
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))

  function handlePressIn(e: GestureResponderEvent) {
    scale.value = withSpring(scaleTo, spring.press)
    if (haptic) Haptics.selectionAsync().catch(() => {})
    onPressIn?.(e)
  }

  function handlePressOut(e: GestureResponderEvent) {
    scale.value = withSpring(1, spring.press)
    onPressOut?.(e)
  }

  function handleLongPress(e: GestureResponderEvent) {
    if (growOnHold) {
      scale.value = withSequence(withSpring(HOLD_GROW_SCALE, spring.press), withSpring(1, spring.press))
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
    }
    onLongPress?.(e)
  }

  return (
    <AnimatedPressable
      ref={ref}
      accessibilityRole="button"
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onLongPress={onLongPress ? handleLongPress : undefined}
      style={[style, animatedStyle, disabled && { opacity: 0.5 }]}
      {...rest}
    />
  )
})
