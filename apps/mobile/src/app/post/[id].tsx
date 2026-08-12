import { Image } from 'expo-image'
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Alert, FlatList, Keyboard, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native'

import type { Post } from '@peuple/rpc'

import { PostCard } from '../../components/PostCard'
import { GifPickerSheet } from '../../components/GifPickerSheet'
import { EmptyState, Screen, TextField, timeAgo } from '../../components/ui'
import { Tappable } from '../../components/Tappable'
import { useCore, useCoreClient } from '../../core/CoreContext'
import { radius, spacing, type, useTheme } from '../../theme'

// Pulls root + replies from the merged timeline rather than a dedicated read
// path, the same way space/[id].tsx groups threads client-side over
// getSpacePosts. See docs/phase-2-ux.md for the known tail-window limit.
const THREAD_READ_LIMIT = 200

const replyMediaCache = new Map<string, string>()

// Feed media is a lazy blob reference (unlike Spaces' inline media) — same
// fetch-on-render pattern as PostCard's MediaTile, just for a single-image
// reply row instead of a carousel.
function ReplyMedia({ reply }: { reply: Post }) {
  const client = useCoreClient()
  const [uri, setUri] = useState<string | null>(replyMediaCache.get(reply.id) ?? null)

  useEffect(() => {
    if (uri || reply.media.length === 0) return
    let cancelled = false
    client
      .getMedia({ author: reply.author, feedId: reply.feedId, blob: reply.media[0].blob })
      .then(({ data }) => {
        if (cancelled) return
        const dataUri = `data:${reply.media[0].mime};base64,${data}`
        replyMediaCache.set(reply.id, dataUri)
        setUri(dataUri)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [uri, client, reply])

  if (reply.media.length === 0) return null
  return <Image source={uri ? { uri } : undefined} style={styles.media} contentFit="cover" />
}

function ReplyRow({ reply }: { reply: Post }) {
  const theme = useTheme()
  return (
    <View style={styles.reply}>
      <View style={{ alignItems: 'center', flexDirection: 'row' }}>
        <Text style={[type.label, { color: theme.accent, fontSize: 14 }]}>{reply.authorName}</Text>
        <Text style={[type.caption, { color: theme.muted, marginLeft: spacing.sm }]}>
          {timeAgo(reply.createdAt)} ago
        </Text>
      </View>
      <ReplyMedia reply={reply} />
      {reply.text ? <Text style={[type.body, { color: theme.text, marginTop: 2 }]}>{reply.text}</Text> : null}
    </View>
  )
}

export default function PostThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const theme = useTheme()
  const { version } = useCore()
  const client = useCoreClient()
  const [root, setRoot] = useState<Post | null | undefined>(undefined) // undefined = loading
  const [replies, setReplies] = useState<Post[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [gifPickerOpen, setGifPickerOpen] = useState(false)
  const list = useRef<FlatList>(null)

  const load = useCallback(async () => {
    try {
      const timeline = await client.getTimeline(THREAD_READ_LIMIT)
      setRoot(timeline.find((p) => p.id === id) ?? null)
      setReplies(
        timeline.filter((p) => p.threadId === id).sort((a, b) => a.createdAt - b.createdAt)
      )
    } catch {
      setRoot(null)
    }
  }, [client, id])

  useFocusEffect(
    useCallback(() => {
      void version // re-query when the core pushes new data
      load()
    }, [load, version])
  )

  const replyCount = useMemo(() => replies.length, [replies])

  // Android's KeyboardAvoidingView resize doesn't re-scroll a list that was
  // already at the bottom, so the composer ends up hidden behind the
  // keyboard until you manually scroll. Force it back into view whenever
  // the keyboard opens — same fix as chat/[id].tsx.
  useEffect(() => {
    const sub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => list.current?.scrollToEnd({ animated: true })
    )
    return () => sub.remove()
  }, [])

  async function send() {
    const text = draft.trim()
    if (!text || !root) return
    setDraft('')
    setBusy(true)
    try {
      const reply = await client.createPost({ text, threadId: root.id })
      setReplies((r) => (r.some((x) => x.id === reply.id) ? r : [...r, reply]))
      requestAnimationFrame(() => list.current?.scrollToEnd({ animated: true }))
    } catch (err: any) {
      Alert.alert('Could not reply', err.message)
    } finally {
      setBusy(false)
    }
  }

  async function sendGif(media: { mime: string; data: string }) {
    if (!root) return
    setBusy(true)
    try {
      const reply = await client.createPost({ text: '', media: [media], threadId: root.id })
      setReplies((r) => (r.some((x) => x.id === reply.id) ? r : [...r, reply]))
      requestAnimationFrame(() => list.current?.scrollToEnd({ animated: true }))
    } catch (err: any) {
      Alert.alert('Could not reply', err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <View style={[styles.header, { borderBottomColor: theme.divider }]}>
        <Tappable onPress={() => router.back()} hitSlop={12}>
          <Text style={{ color: theme.accent, fontSize: 17 }}>‹ Back</Text>
        </Tappable>
        <Text style={[type.label, { color: theme.text }]}>Post</Text>
        <View style={{ width: 44 }} />
      </View>

      {root === undefined ? null : root === null ? (
        <EmptyState
          icon="alert-circle-outline"
          title="Post not found"
          hint="This post is outside what's replicated to your device right now."
        />
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <FlatList
            ref={list}
            data={replies}
            keyExtractor={(p) => p.id}
            ListHeaderComponent={<PostCard post={root} replyCount={replyCount} />}
            renderItem={({ item }) => <ReplyRow reply={item} />}
            contentContainerStyle={{ flexGrow: 1, paddingVertical: spacing.sm }}
          />
          <View style={[styles.composer, { borderTopColor: theme.divider }]}>
            <Tappable
              scaleTo={0.9}
              onPress={() => setGifPickerOpen(true)}
              disabled={busy}
              style={[styles.gifButton, { borderColor: theme.border }]}
            >
              <Text style={[type.caption, { color: theme.muted, fontWeight: '700' }]}>GIF</Text>
            </Tappable>
            <TextField
              placeholder="Reply…"
              value={draft}
              onChangeText={setDraft}
              style={{ flex: 1, marginHorizontal: 0, minHeight: 44 }}
              onSubmitEditing={send}
              returnKeyType="send"
              editable={!busy}
            />
            <Tappable
              scaleTo={0.9}
              onPress={send}
              disabled={busy || !draft.trim()}
              style={[styles.send, { backgroundColor: theme.accent }]}
            >
              <Text style={{ color: theme.accentText, fontWeight: '700' }}>↑</Text>
            </Tappable>
          </View>
        </KeyboardAvoidingView>
      )}

      <GifPickerSheet visible={gifPickerOpen} onClose={() => setGifPickerOpen(false)} onSelect={sendGif} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  composer: {
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.sm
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
  media: {
    aspectRatio: 1,
    borderRadius: radius.sm,
    marginTop: spacing.xs,
    width: 200
  },
  reply: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  send: {
    alignItems: 'center',
    borderRadius: radius.full,
    height: 40,
    justifyContent: 'center',
    width: 40
  }
})
