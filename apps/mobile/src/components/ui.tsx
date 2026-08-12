// Small building blocks shared by every screen.
import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { type ComponentProps, type ReactNode } from 'react'
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'

import { PRESS_SCALE, radius, spacing, type, useTheme } from '../theme'
import { Tappable } from './Tappable'

export function Screen({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <View style={[{ flex: 1, backgroundColor: theme.bg, paddingTop: insets.top }, style]}>
      {children}
    </View>
  )
}

export function Title({ children }: { children: ReactNode }) {
  const theme = useTheme()
  return (
    <Text style={[type.title, { color: theme.text, marginHorizontal: spacing.md, marginVertical: spacing.sm }]}>
      {children}
    </Text>
  )
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false
}: {
  label: string
  onPress: () => void
  variant?: 'primary' | 'ghost' | 'danger'
  disabled?: boolean
  loading?: boolean
}) {
  const theme = useTheme()
  const bg =
    variant === 'primary' ? theme.accent : variant === 'danger' ? theme.danger : 'transparent'
  const fg = variant === 'ghost' ? theme.accent : theme.accentText
  return (
    <Tappable
      onPress={onPress}
      disabled={disabled || loading}
      scaleTo={PRESS_SCALE}
      style={[styles.button, { backgroundColor: bg }]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[type.label, { color: fg }]}>{label}</Text>
      )}
    </Tappable>
  )
}

export function TextField(props: TextInputProps) {
  const theme = useTheme()
  return (
    <TextInput
      placeholderTextColor={theme.muted}
      {...props}
      style={[
        styles.input,
        type.body,
        { backgroundColor: theme.card, borderColor: theme.divider, color: theme.text },
        props.style
      ]}
    />
  )
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const theme = useTheme()
  return <View style={[styles.card, { backgroundColor: theme.card }, style]}>{children}</View>
}

/** Hairline separator for full-bleed lists — lighter than a bordered card. */
export function Divider({ inset = 0 }: { inset?: number }) {
  const theme = useTheme()
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: theme.divider, marginLeft: inset }} />
}

export function Avatar({ name, uri, size = 44 }: { name: string; uri?: string | null; size?: number }) {
  const theme = useTheme()
  const initial = (name || '?').trim().charAt(0).toUpperCase()
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: theme.accent,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden'
      }}
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size }} contentFit="cover" />
      ) : (
        <Text style={{ color: theme.accentText, fontSize: size * 0.42, fontWeight: '700' }}>
          {initial}
        </Text>
      )}
    </View>
  )
}

/**
 * The avatar/title/subtitle/trailing row repeated across Chats, Contacts and
 * Spaces — one place for the press feedback and staggered entrance so the
 * three lists feel like the same material.
 */
export function ListRow({
  index = 0,
  leading,
  title,
  subtitle,
  trailing,
  onPress,
  onLongPress
}: {
  index?: number
  leading?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  trailing?: ReactNode
  onPress?: () => void
  onLongPress?: () => void
}) {
  const theme = useTheme()
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 10) * 30).damping(20).springify()}>
      <Tappable
        onPress={onPress}
        onLongPress={onLongPress}
        growOnHold={!!onLongPress}
        style={styles.row}
      >
        {leading}
        <View style={{ flex: 1, marginLeft: leading ? spacing.sm + 4 : 0 }}>
          <Text style={[type.label, { color: theme.text }]}>{title}</Text>
          {subtitle ? (
            <Text numberOfLines={1} style={[type.caption, { color: theme.muted, marginTop: 1 }]}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {trailing}
      </Tappable>
    </Animated.View>
  )
}

/** Small pill-segmented filter control — e.g. All/Unread on Chats and Peuple. */
export function SegmentedToggle<T extends string>({
  value,
  options,
  onChange
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  const theme = useTheme()
  return (
    <View style={[styles.segmented, { backgroundColor: theme.card }]}>
      {options.map((opt) => (
        <Tappable
          key={opt.value}
          haptic
          onPress={() => onChange(opt.value)}
          style={[styles.segment, value === opt.value && { backgroundColor: theme.accent }]}
        >
          <Text
            style={[
              type.caption,
              { color: value === opt.value ? theme.accentText : theme.muted, fontWeight: '600' }
            ]}
          >
            {opt.label}
          </Text>
        </Tappable>
      ))}
    </View>
  )
}

export function EmptyState({
  icon,
  title,
  hint
}: {
  icon: ComponentProps<typeof Ionicons>['name']
  title: string
  hint: string
}) {
  const theme = useTheme()
  return (
    <Animated.View entering={FadeIn.duration(280)} style={styles.empty}>
      <Ionicons name={icon} size={46} color={theme.muted} />
      <Text style={[type.heading, { color: theme.text, marginTop: spacing.md }]}>{title}</Text>
      <Text
        style={[type.body, { color: theme.muted, textAlign: 'center', marginTop: spacing.sm }]}
      >
        {hint}
      </Text>
    </Animated.View>
  )
}

export function timeAgo(ts: number): string {
  const s = Math.max(1, Math.floor((Date.now() - ts) / 1000))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h`
  return `${Math.floor(h / 24)}d`
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderRadius: radius.md,
    justifyContent: 'center',
    marginHorizontal: spacing.md,
    marginVertical: spacing.xs,
    minHeight: 50,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 4
  },
  card: {
    borderRadius: radius.lg,
    marginHorizontal: spacing.md,
    marginVertical: spacing.xs + 2,
    padding: spacing.md
  },
  empty: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl
  },
  input: {
    borderRadius: radius.md,
    borderWidth: 1,
    marginHorizontal: spacing.md,
    marginVertical: spacing.xs,
    minHeight: 50,
    paddingHorizontal: spacing.md
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4
  },
  segment: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6
  },
  segmented: {
    borderRadius: radius.full,
    flexDirection: 'row',
    overflow: 'hidden'
  }
})
