import { Ionicons } from '@expo/vector-icons'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { Image } from 'expo-image'
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react'
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View
} from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring
} from 'react-native-reanimated'

import type { Contact, Message } from '@peuple/rpc'

import { Avatar, Screen, TextField, timeAgo } from '../../components/ui'
import { GifPickerSheet } from '../../components/GifPickerSheet'
import { Tappable } from '../../components/Tappable'
import { useCore, useCoreClient } from '../../core/CoreContext'
import { Events } from '../../core/client'
import { palette, radius, spacing, spring, type, type Theme, useTheme, useThemeMode } from '../../theme'

const mediaCache = new Map<string, string>()

function BubbleMedia({ message, mine, contactId }: { message: Message; mine: boolean; contactId: string }) {
  const client = useCoreClient()
  const cacheKey = `${contactId}/${message.id}`
  const [uri, setUri] = useState<string | null>(mediaCache.get(cacheKey) ?? null)

  useEffect(() => {
    if (uri || message.media.length === 0) return
    let cancelled = false
    client
      .getDmMedia(contactId, { fromMe: mine, blob: message.media[0].blob })
      .then(({ data }) => {
        if (cancelled) return
        const dataUri = `data:${message.media[0].mime};base64,${data}`
        mediaCache.set(cacheKey, dataUri)
        setUri(dataUri)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [uri, cacheKey, client, contactId, mine, message.media])

  if (message.media.length === 0) return null
  return (
    <View style={styles.media}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      ) : (
        <ActivityIndicator style={StyleSheet.absoluteFill} />
      )}
    </View>
  )
}

// A quoted reply needs to read clearly regardless of which bubble color
// it's sitting in — theme.muted has fine contrast in a "them" bubble but
// nearly disappears against the navy "mine" bubble. Instead of branching
// on `mine` (still bubble-color-dependent, still fragile if bubble colors
// ever change), invert relative to the *resolved* theme scheme: a solid
// light chip with dark text in dark mode, dark chip with light text in
// light mode. That's guaranteed to contrast against either bubble color,
// in either theme. Uses the app's own theme-mode `scheme` (not raw
// useColorScheme) so it stays correct if the user has an explicit
// light/dark override that differs from the OS setting.
function QuotedPreview({ message }: { message: Message }) {
  const { scheme } = useThemeMode()
  const isDark = scheme === 'dark'
  const bg = isDark ? palette.paper : palette.ink
  const fg = isDark ? palette.ink : palette.paper
  return (
    <View style={[styles.quote, { backgroundColor: bg }]}>
      <Text style={[type.caption, { color: fg }]} numberOfLines={1}>
        {message.deleted ? 'Message deleted' : message.text}
      </Text>
    </View>
  )
}

function ReactionPills({
  message,
  myKey,
  align,
  onToggle
}: {
  message: Message
  myKey?: string
  align: 'flex-end' | 'flex-start'
  onToggle: (emoji: string) => void
}) {
  const theme = useTheme()
  const entries = Object.entries(message.reactions ?? {}).filter(([, ids]) => ids.length > 0)
  if (entries.length === 0) return null
  return (
    <View style={[styles.reactionRow, { alignSelf: align }]}>
      {entries.map(([emoji, ids]) => {
        const mineReacted = !!myKey && ids.includes(myKey)
        return (
          <Tappable
            key={emoji}
            haptic
            scaleTo={0.9}
            onPress={() => onToggle(emoji)}
            style={[
              styles.reactionPill,
              {
                backgroundColor: mineReacted ? 'rgba(212, 167, 44, 0.24)' : theme.card,
                borderColor: mineReacted ? theme.accent2 : theme.border
              }
            ]}
          >
            <Text style={type.caption}>
              {emoji} {ids.length}
            </Text>
          </Tappable>
        )
      })}
    </View>
  )
}

// WhatsApp/Telegram-style swipe: drag a bubble away from the edge it's
// anchored to and past a threshold to reply, springing back either way.
// Direction is signed by which side the bubble sits on so the gesture
// always reads as "pull toward the center of the screen."
const SWIPE_TRIGGER = 56
const SWIPE_MAX = 78

function SwipeToReply({
  mine,
  onReply,
  children
}: {
  mine: boolean
  onReply: () => void
  children: React.ReactNode
}) {
  const theme = useTheme()
  const translateX = useSharedValue(0)
  const sign = mine ? -1 : 1

  function fireReply() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    onReply()
  }

  const pan = Gesture.Pan()
    .activeOffsetX(mine ? [-8, 10000] : [-10000, 8])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      const raw = e.translationX * sign
      translateX.value = Math.max(0, Math.min(raw, SWIPE_MAX)) * sign
    })
    .onEnd((e) => {
      const revealed = e.translationX * sign
      if (revealed > SWIPE_TRIGGER) runOnJS(fireReply)()
      translateX.value = withSpring(0, spring.snapBack)
    })

  const bubbleStyle = useAnimatedStyle(() => ({ transform: [{ translateX: translateX.value }] }))
  const iconStyle = useAnimatedStyle(() => ({
    opacity: Math.min(Math.abs(translateX.value) / SWIPE_TRIGGER, 1),
    transform: [{ scale: 0.6 + Math.min(Math.abs(translateX.value) / SWIPE_TRIGGER, 1) * 0.4 }]
  }))

  return (
    <View style={[styles.bubbleRow, { justifyContent: mine ? 'flex-end' : 'flex-start' }]}>
      <Animated.View style={[styles.replyHintSlot, mine ? { right: spacing.sm } : { left: spacing.sm }, iconStyle]}>
        <View style={[styles.replyHint, { backgroundColor: theme.card }]}>
          <Ionicons name="arrow-undo" size={16} color={theme.accent} />
        </View>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={[{ maxWidth: '78%' }, bubbleStyle]}>{children}</Animated.View>
      </GestureDetector>
    </View>
  )
}

function Bubble({
  message,
  mine,
  myKey,
  contactId,
  replyToMessage,
  onLongPress,
  onToggleReaction
}: {
  message: Message
  mine: boolean
  myKey?: string
  contactId: string
  replyToMessage: Message | null
  onLongPress: () => void
  onToggleReaction: (emoji: string) => void
}) {
  const theme = useTheme()
  const metaColor = mine ? theme.bubbleMeText : theme.muted
  const align = mine ? 'flex-end' : 'flex-start'
  return (
    <View style={{ maxWidth: '100%' }}>
      <Tappable
        scaleTo={0.985}
        growOnHold
        onLongPress={message.deleted ? undefined : onLongPress}
        style={[
          styles.bubble,
          {
            alignSelf: align,
            backgroundColor: mine ? theme.bubbleMe : theme.bubbleThem,
            borderBottomRightRadius: mine ? 4 : radius.lg,
            borderBottomLeftRadius: mine ? radius.lg : 4
          }
        ]}
      >
        {replyToMessage && <QuotedPreview message={replyToMessage} />}
        {message.deleted ? (
          <Text style={[type.body, { color: metaColor, fontStyle: 'italic', opacity: 0.7 }]}>
            Message deleted
          </Text>
        ) : (
          <>
            <BubbleMedia message={message} mine={mine} contactId={contactId} />
            {message.text ? (
              <Text style={[type.body, { color: mine ? theme.bubbleMeText : theme.bubbleThemText }]}>
                {message.text}
              </Text>
            ) : null}
          </>
        )}
        <View style={styles.metaRow}>
          {message.starred && <Ionicons name="star" size={12} color={theme.accent2} />}
          {message.edited && !message.deleted && (
            <Text style={[type.caption, { color: metaColor, opacity: 0.7 }]}>edited</Text>
          )}
          <Text style={[type.caption, { color: metaColor, opacity: 0.7 }]}>{timeAgo(message.sentAt)} ago</Text>
          {mine && !message.deleted && (
            <Ionicons
              name={message.delivered ? 'checkmark-done' : 'checkmark'}
              size={14}
              color={metaColor}
              style={{ opacity: 0.7 }}
            />
          )}
        </View>
      </Tappable>
      {!message.deleted && (
        <ReactionPills message={message} myKey={myKey} align={align} onToggle={onToggleReaction} />
      )}
    </View>
  )
}

function SheetAction({
  icon,
  label,
  onPress,
  theme,
  danger
}: {
  icon: ComponentProps<typeof Ionicons>['name']
  label: string
  onPress: () => void
  theme: Theme
  danger?: boolean
}) {
  const color = danger ? theme.danger : theme.text
  return (
    <Tappable scaleTo={0.98} onPress={onPress} style={styles.sheetRow}>
      <Ionicons name={icon} size={20} color={color} />
      <Text style={[type.body, { color, marginLeft: spacing.md }]}>{label}</Text>
    </Tappable>
  )
}

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏']

function MessageActionSheet({
  message,
  mine,
  onClose,
  onReply,
  onCopy,
  onEdit,
  onDelete,
  onReact,
  onToggleStar
}: {
  message: Message | null
  mine: boolean
  onClose: () => void
  onReply: () => void
  onCopy: () => void
  onEdit: () => void
  onDelete: (forEveryone: boolean) => void
  onReact: (emoji: string) => void
  onToggleStar: () => void
}) {
  const theme = useTheme()
  if (!message) return null
  const act = (fn: () => void) => () => {
    fn()
    onClose()
  }
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <Pressable style={styles.sheetBackdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: theme.card }]} onPress={() => {}}>
          <View style={styles.quickReactionRow}>
            {QUICK_REACTIONS.map((emoji) => (
              <Tappable key={emoji} scaleTo={0.8} haptic onPress={act(() => onReact(emoji))} hitSlop={6}>
                <Text style={{ fontSize: 26 }}>{emoji}</Text>
              </Tappable>
            ))}
          </View>
          <SheetAction icon="arrow-undo-outline" label="Reply" onPress={act(onReply)} theme={theme} />
          <SheetAction icon="copy-outline" label="Copy" onPress={act(onCopy)} theme={theme} />
          <SheetAction
            icon={message.starred ? 'star' : 'star-outline'}
            label={message.starred ? 'Unstar' : 'Star'}
            onPress={act(onToggleStar)}
            theme={theme}
          />
          {mine && (
            <SheetAction icon="create-outline" label="Edit" onPress={act(onEdit)} theme={theme} />
          )}
          {mine && (
            <SheetAction
              icon="trash-outline"
              label="Delete for everyone"
              danger
              onPress={act(() => onDelete(true))}
              theme={theme}
            />
          )}
          <SheetAction
            icon="close-circle-outline"
            label="Delete for me"
            onPress={act(() => onDelete(false))}
            theme={theme}
          />
        </Pressable>
      </Pressable>
    </Modal>
  )
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const theme = useTheme()
  const { profile, refreshUnread } = useCore()
  const client = useCoreClient()
  const [contact, setContact] = useState<Contact | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [replyTo, setReplyTo] = useState<Message | null>(null)
  const [editing, setEditing] = useState<Message | null>(null)
  const [actionsFor, setActionsFor] = useState<Message | null>(null)
  const [searchQuery, setSearchQuery] = useState<string | null>(null)
  const [showStarredOnly, setShowStarredOnly] = useState(false)
  const [gifPickerOpen, setGifPickerOpen] = useState(false)
  const list = useRef<FlatList>(null)

  const load = useCallback(async () => {
    try {
      const [msgs, contacts] = await Promise.all([client.getMessages(id, 100), client.listContacts()])
      setMessages(msgs)
      setContact(contacts.find((c) => c.publicKey === id) ?? null)
      await client.markRead(id)
      await refreshUnread()
    } catch {}
  }, [client, id, refreshUnread])

  useFocusEffect(
    useCallback(() => {
      load()
    }, [load])
  )

  // Live updates while the chat is open.
  useEffect(() => {
    return client.onEvent((event) => {
      if (event.kind === Events.MESSAGE_RECEIVED) {
        const msg = event.data as Message
        if (msg.from === id) {
          setMessages((m) => [...m, msg])
          client
            .markRead(id)
            .then(refreshUnread)
            .catch(() => {})
        }
      } else if (event.kind === Events.MESSAGE_UPDATED) {
        const data = event.data as { contact: string }
        if (data.contact === id) load()
      }
    })
  }, [client, id, refreshUnread, load])

  // Android's KeyboardAvoidingView resize doesn't re-scroll a list that was
  // already at the bottom, so the last message ends up hidden behind the
  // keyboard/composer until you manually scroll. Force it back into view
  // whenever the keyboard opens, same idea as the onContentSizeChange
  // re-scroll below for new messages.
  useEffect(() => {
    const sub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => list.current?.scrollToEnd({ animated: true })
    )
    return () => sub.remove()
  }, [])

  function cancelComposerMode() {
    setReplyTo(null)
    setEditing(null)
    setDraft('')
  }

  async function send() {
    const text = draft.trim()
    if (!text) return
    setDraft('')
    Haptics.selectionAsync().catch(() => {})
    try {
      if (editing) {
        const editedId = editing.id
        setEditing(null)
        await client.editMessage(id, editedId, text)
        setMessages((m) => m.map((msg) => (msg.id === editedId ? { ...msg, text, edited: true } : msg)))
        return
      }
      const msg = await client.sendMessage(id, text, { replyTo: replyTo?.id ?? null })
      setMessages((m) => [...m, msg])
      setReplyTo(null)
    } catch {}
  }

  // GIFs send immediately on pick, same as WhatsApp/Telegram — no
  // draft-editing step for them the way there is for typed text.
  async function sendGif(media: { mime: string; data: string }) {
    Haptics.selectionAsync().catch(() => {})
    try {
      const msg = await client.sendMessage(id, '', { replyTo: replyTo?.id ?? null, media: [media] })
      setMessages((m) => [...m, msg])
      setReplyTo(null)
    } catch {}
  }

  async function handleCopy(message: Message) {
    await Clipboard.setStringAsync(message.text)
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
  }

  function handleReply(message: Message) {
    setEditing(null)
    setReplyTo(message)
  }

  function handleEdit(message: Message) {
    setReplyTo(null)
    setEditing(message)
    setDraft(message.text)
  }

  async function handleDelete(message: Message, forEveryone: boolean) {
    try {
      await client.deleteMessage(id, message.id, { forEveryone })
      if (!forEveryone) {
        setMessages((m) => m.filter((msg) => msg.id !== message.id))
      } else {
        setMessages((m) => m.map((msg) => (msg.id === message.id ? { ...msg, deleted: true, text: '' } : msg)))
      }
    } catch {}
  }

  async function handleReact(message: Message, emoji: string) {
    const mineReacted = !!profile?.publicKey && (message.reactions?.[emoji] ?? []).includes(profile.publicKey)
    try {
      await client.reactToMessage(id, message.id, emoji, { remove: mineReacted })
      setMessages((m) =>
        m.map((msg) => {
          if (msg.id !== message.id || !profile?.publicKey) return msg
          const reactions = { ...(msg.reactions ?? {}) }
          const reactedBy = reactions[emoji] ?? []
          reactions[emoji] = mineReacted
            ? reactedBy.filter((k) => k !== profile.publicKey)
            : [...reactedBy, profile.publicKey]
          if (reactions[emoji].length === 0) delete reactions[emoji]
          return { ...msg, reactions }
        })
      )
    } catch {}
  }

  async function handleToggleStar(message: Message) {
    const starred = !message.starred
    try {
      await client.starMessage(message.id, starred)
      setMessages((m) => m.map((msg) => (msg.id === message.id ? { ...msg, starred } : msg)))
    } catch {}
  }

  const composerLabel = editing ? 'Editing' : replyTo ? 'Replying to' : null
  const composerPreviewText = editing ? editing.text : replyTo?.text
  const visibleMessages = messages
    .filter((m) => !showStarredOnly || m.starred)
    .filter((m) => !searchQuery || m.text.toLowerCase().includes(searchQuery.toLowerCase()))

  return (
    <Screen>
      <View style={[styles.header, { borderBottomColor: theme.divider }]}>
        <Tappable onPress={() => router.back()} hitSlop={12}>
          <Text style={{ color: theme.accent, fontSize: 17 }}>‹ Back</Text>
        </Tappable>
        <View style={styles.headerCenter}>
          <Avatar name={contact?.name ?? '?'} uri={contact?.avatar} size={30} />
          <Text style={[type.label, { color: theme.text, marginLeft: spacing.sm }]}>
            {contact?.name ?? '…'}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <Tappable onPress={() => setShowStarredOnly((v) => !v)} hitSlop={8}>
            <Ionicons
              name={showStarredOnly ? 'star' : 'star-outline'}
              size={20}
              color={showStarredOnly ? theme.accent2 : theme.text}
            />
          </Tappable>
          <Tappable onPress={() => setSearchQuery((q) => (q === null ? '' : null))} hitSlop={8}>
            <Ionicons name="search-outline" size={20} color={searchQuery !== null ? theme.accent : theme.text} />
          </Tappable>
        </View>
      </View>

      {searchQuery !== null && (
        <View style={[styles.searchBar, { borderBottomColor: theme.divider, backgroundColor: theme.card }]}>
          <Ionicons name="search-outline" size={16} color={theme.muted} />
          <TextField
            placeholder="Search in this chat…"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoFocus
            style={{ flex: 1, marginHorizontal: spacing.sm, minHeight: 32, borderWidth: 0 }}
          />
        </View>
      )}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <FlatList
          ref={list}
          data={visibleMessages}
          keyExtractor={(m) => m.id}
          renderItem={({ item }) => (
            <SwipeToReply mine={item.from === profile?.publicKey} onReply={() => handleReply(item)}>
              <Bubble
                message={item}
                mine={item.from === profile?.publicKey}
                myKey={profile?.publicKey}
                contactId={id}
                replyToMessage={item.replyTo ? messages.find((m) => m.id === item.replyTo) ?? null : null}
                onLongPress={() => setActionsFor(item)}
                onToggleReaction={(emoji) => handleReact(item, emoji)}
              />
            </SwipeToReply>
          )}
          contentContainerStyle={{ paddingVertical: spacing.md }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
        />

        {composerLabel && (
          <View style={[styles.composerPreview, { borderTopColor: theme.divider, backgroundColor: theme.card }]}>
            <View style={{ flex: 1 }}>
              <Text style={[type.label, { color: theme.accent }]}>{composerLabel}</Text>
              <Text style={[type.caption, { color: theme.muted }]} numberOfLines={1}>
                {composerPreviewText}
              </Text>
            </View>
            <Tappable onPress={cancelComposerMode} hitSlop={8}>
              <Ionicons name="close-outline" size={20} color={theme.muted} />
            </Tappable>
          </View>
        )}

        <View style={[styles.composer, { borderTopColor: theme.divider }]}>
          <Tappable
            scaleTo={0.9}
            onPress={() => setGifPickerOpen(true)}
            style={[styles.gifButton, { borderColor: theme.border }]}
          >
            <Text style={[type.caption, { color: theme.muted, fontWeight: '700' }]}>GIF</Text>
          </Tappable>
          <TextField
            placeholder="Encrypted message…"
            value={draft}
            onChangeText={setDraft}
            style={{ flex: 1, marginHorizontal: 0, minHeight: 44 }}
            onSubmitEditing={send}
            returnKeyType="send"
          />
          <Tappable
            scaleTo={0.9}
            onPress={send}
            disabled={!draft.trim()}
            style={[styles.send, { backgroundColor: theme.accent }]}
          >
            <Text style={{ color: theme.accentText, fontWeight: '700' }}>↑</Text>
          </Tappable>
        </View>
      </KeyboardAvoidingView>

      <GifPickerSheet visible={gifPickerOpen} onClose={() => setGifPickerOpen(false)} onSelect={sendGif} />

      <MessageActionSheet
        message={actionsFor}
        mine={actionsFor?.from === profile?.publicKey}
        onClose={() => setActionsFor(null)}
        onReply={() => actionsFor && handleReply(actionsFor)}
        onCopy={() => actionsFor && handleCopy(actionsFor)}
        onEdit={() => actionsFor && handleEdit(actionsFor)}
        onDelete={(forEveryone) => actionsFor && handleDelete(actionsFor, forEveryone)}
        onReact={(emoji) => actionsFor && handleReact(actionsFor, emoji)}
        onToggleStar={() => actionsFor && handleToggleStar(actionsFor)}
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  bubble: {
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  bubbleRow: {
    flexDirection: 'row',
    marginVertical: 3,
    paddingHorizontal: spacing.md
  },
  composer: {
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.sm
  },
  composerPreview: {
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  gifButton: {
    alignItems: 'center',
    borderRadius: radius.sm,
    borderWidth: 1,
    height: 32,
    justifyContent: 'center',
    width: 40
  },
  header: {
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  headerActions: { flexDirection: 'row', gap: spacing.md, width: 60, justifyContent: 'flex-end' },
  headerCenter: { alignItems: 'center', flexDirection: 'row' },
  media: {
    aspectRatio: 1,
    backgroundColor: 'rgba(0,0,0,0.08)',
    borderRadius: radius.sm,
    marginBottom: spacing.xs,
    overflow: 'hidden',
    width: 200
  },
  metaRow: { alignItems: 'center', flexDirection: 'row', gap: 4, marginTop: 2 },
  quickReactionRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.lg
  },
  quote: {
    borderRadius: radius.sm,
    marginBottom: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4
  },
  reactionPill: {
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 1
  },
  reactionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 2
  },
  replyHintSlot: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    position: 'absolute',
    top: 0
  },
  replyHint: {
    alignItems: 'center',
    borderRadius: radius.full,
    height: 30,
    justifyContent: 'center',
    width: 30
  },
  send: {
    alignItems: 'center',
    borderRadius: radius.full,
    height: 40,
    justifyContent: 'center',
    width: 40
  },
  sheet: {
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingBottom: spacing.xl,
    paddingTop: spacing.md
  },
  sheetBackdrop: {
    backgroundColor: 'rgba(0,0,0,0.4)',
    flex: 1,
    justifyContent: 'flex-end'
  },
  sheetRow: {
    alignItems: 'center',
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md
  },
  searchBar: {
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs
  }
})
