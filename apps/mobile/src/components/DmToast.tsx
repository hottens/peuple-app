import * as Haptics from 'expo-haptics'
import { router, usePathname } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Animated, Pressable, Text } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { EventPayload, Message } from '@peuple/rpc'

import { Events } from '../core/client'
import { useCoreClient } from '../core/CoreContext'
import { radius, spacing, type, useTheme } from '../theme'
import { Avatar } from './ui'

const VISIBLE_MS = 3500

interface ToastState {
  message: Message
  name: string
  avatar: string | null
}

// Shows a top banner when a DM arrives while the sender's chat isn't the
// screen already on-screen (no point interrupting an active conversation).
export function DmToast() {
  const theme = useTheme()
  const client = useCoreClient()
  const pathname = usePathname()
  const [toast, setToast] = useState<ToastState | null>(null)
  const offset = useRef(new Animated.Value(-120)).current
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const insets = useSafeAreaInsets()

  useEffect(() => {
    return client.onEvent(async (event: EventPayload) => {
      if (event.kind !== Events.MESSAGE_RECEIVED) return
      const message = event.data as Message
      if (decodeURIComponent(pathname) === `/chat/${message.from}`) return

      const contacts = await client.listContacts().catch(() => [])
      const contact = contacts.find((c) => c.publicKey === message.from)
      setToast({ message, name: contact?.name || 'Unknown', avatar: contact?.avatar ?? null })
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    })
  }, [client, pathname])

  useEffect(() => {
    if (!toast) return
    Animated.spring(offset, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start()
    if (hideTimer.current) clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(dismiss, VISIBLE_MS)
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast])

  function dismiss() {
    Animated.timing(offset, { toValue: -120, duration: 200, useNativeDriver: true }).start(() =>
      setToast(null)
    )
  }

  if (!toast) return null

  return (
    <Animated.View
      style={{
        position: 'absolute',
        top: insets.top + spacing.xs,
        left: spacing.md,
        right: spacing.md,
        transform: [{ translateY: offset }],
        zIndex: 100
      }}
    >
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          dismiss()
          router.push({ pathname: '/chat/[id]', params: { id: toast.message.from } })
        }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: theme.card,
          borderColor: theme.border,
          borderWidth: 1,
          borderRadius: radius.lg,
          padding: spacing.sm,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.15,
          shadowRadius: 8,
          elevation: 6
        }}
      >
        <Avatar name={toast.name} uri={toast.avatar} size={36} />
        <Animated.View style={{ flex: 1, marginLeft: spacing.sm }}>
          <Text style={[type.label, { color: theme.text }]}>{toast.name}</Text>
          <Text numberOfLines={1} style={[type.body, { color: theme.muted, fontSize: 14 }]}>
            {toast.message.text}
          </Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  )
}
