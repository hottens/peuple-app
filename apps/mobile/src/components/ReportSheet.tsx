import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'

import type { ReportReason } from '../core/client'
import { useCoreClient } from '../core/CoreContext'
import { radius, spacing, type, useTheme } from '../theme'
import { Tappable } from './Tappable'

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'spam', label: 'Spam' },
  { value: 'harassment', label: 'Harassment or abuse' },
  { value: 'csam', label: 'Child sexual abuse material' },
  { value: 'other', label: 'Other' }
]

// Deplatforms the identity, doesn't delete anything — see
// docs/phase-2-ux.md's moderation section. Delivery is one-way and best
// effort: it either reaches the moderation intake and acks, or fails
// outright (no silent drop) if nothing's listening right now.
export function ReportSheet({
  publicKey,
  contextId,
  visible,
  onClose
}: {
  publicKey: string | null
  contextId?: string
  visible: boolean
  onClose: () => void
}) {
  const theme = useTheme()
  const client = useCoreClient()
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')

  function close() {
    if (status === 'sending') return
    setStatus('idle')
    onClose()
  }

  async function submit(reason: ReportReason) {
    if (!publicKey) return
    setStatus('sending')
    try {
      await client.reportUser({ publicKey, reason, contextId })
      setStatus('sent')
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
      setTimeout(() => {
        setStatus('idle')
        onClose()
      }, 900)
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
          {status === 'sent' ? (
            <View style={styles.center}>
              <Ionicons name="checkmark-circle" size={28} color={theme.accent} />
              <Text style={[type.label, { color: theme.text, marginTop: spacing.sm }]}>Report sent</Text>
            </View>
          ) : status === 'error' ? (
            <View style={styles.center}>
              <Ionicons name="alert-circle-outline" size={28} color={theme.danger} />
              <Text style={[type.label, { color: theme.text, marginTop: spacing.sm }]}>
                Couldn&apos;t reach moderation
              </Text>
              <Text style={[type.caption, { color: theme.muted, marginTop: spacing.xs, textAlign: 'center' }]}>
                Try again in a bit.
              </Text>
            </View>
          ) : (
            <>
              <Text style={[type.label, { color: theme.text, marginBottom: spacing.sm }]}>Report</Text>
              {REASONS.map((r) => (
                <Tappable
                  key={r.value}
                  disabled={status === 'sending'}
                  onPress={() => submit(r.value)}
                  style={styles.row}
                >
                  <Text style={[type.body, { color: r.value === 'csam' ? theme.danger : theme.text }]}>
                    {r.label}
                  </Text>
                </Tappable>
              ))}
            </>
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
