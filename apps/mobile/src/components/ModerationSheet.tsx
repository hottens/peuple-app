import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'

import { spacing, radius, type, useTheme } from '../theme'
import { Tappable } from './Tappable'

export interface ModerationAction {
  key: string
  label: string
  danger?: boolean
  run: () => Promise<void>
}

// Generic action-list bottom sheet for space-internal moderation (role
// changes, remove-post) — same shape as ReportSheet, but for actions that
// mutate the space itself rather than reporting a user out-of-band. Unlike
// ReportSheet, these calls only *propose* a change: core/lib/spaces.js's
// apply() is the actual authority and silently drops anything the caller
// isn't permitted to do, so a successful call here doesn't guarantee the
// change lands — the UI reflects reality once the resulting event/refetch
// comes back.
export function ModerationSheet({
  visible,
  onClose,
  title,
  actions
}: {
  visible: boolean
  onClose: () => void
  title: string
  actions: ModerationAction[]
}) {
  const theme = useTheme()
  const [status, setStatus] = useState<'idle' | 'busy' | 'error'>('idle')

  function close() {
    if (status === 'busy') return
    setStatus('idle')
    onClose()
  }

  async function run(action: ModerationAction) {
    setStatus('busy')
    try {
      await action.run()
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
      setStatus('idle')
      onClose()
    } catch {
      setStatus('error')
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {})
    }
  }

  if (!visible) return null
  return (
    <Modal transparent animationType="fade" visible onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable style={[styles.sheet, { backgroundColor: theme.card }]} onPress={() => {}}>
          <Text style={[type.label, { color: theme.text, marginBottom: spacing.sm }]}>{title}</Text>
          {status === 'error' && (
            <Text style={[type.caption, { color: theme.danger, marginBottom: spacing.sm }]}>
              Couldn&apos;t apply that — try again.
            </Text>
          )}
          {actions.map((a) => (
            <Tappable key={a.key} disabled={status === 'busy'} onPress={() => run(a)} style={styles.row}>
              <Text style={[type.body, { color: a.danger ? theme.danger : theme.text }]}>{a.label}</Text>
            </Tappable>
          ))}
          {actions.length === 0 && (
            <View style={styles.center}>
              <Ionicons name="lock-closed-outline" size={22} color={theme.muted} />
              <Text style={[type.caption, { color: theme.muted, marginTop: spacing.xs }]}>
                No actions available for your role.
              </Text>
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: 'rgba(0,0,0,0.4)',
    flex: 1,
    justifyContent: 'flex-end'
  },
  center: {
    alignItems: 'center',
    paddingVertical: spacing.lg
  },
  row: {
    paddingVertical: spacing.md
  },
  sheet: {
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md
  }
})
