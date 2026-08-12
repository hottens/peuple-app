import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  View
} from 'react-native'

import type { Space, SpacePost } from '@peuple/rpc'

import { EmptyState, Screen, TextField, timeAgo } from '../../components/ui'
import { GifPickerSheet } from '../../components/GifPickerSheet'
import { ModerationSheet } from '../../components/ModerationSheet'
import { Tappable } from '../../components/Tappable'
import { useCoreClient } from '../../core/CoreContext'
import { Events } from '../../core/client'
import { radius, spacing, type, useTheme } from '../../theme'

const CAN_MODERATE = new Set<Space['myRole']>(['moderator', 'admin', 'owner'])

interface Thread {
  root: SpacePost
  replies: SpacePost[]
}

function groupThreads(posts: SpacePost[]): Thread[] {
  const threads = new Map<string, Thread>()
  for (const post of posts) {
    if (!post.threadId) {
      threads.set(post.id, { root: post, replies: [] })
    }
  }
  for (const post of posts) {
    if (post.threadId) {
      const thread = threads.get(post.threadId)
      if (thread) thread.replies.push(post)
      else threads.set(post.id, { root: post, replies: [] }) // orphan reply, show as root
    }
  }
  return [...threads.values()].sort((a, b) => a.root.createdAt - b.root.createdAt)
}

function PostView({
  post,
  isReply,
  onReply,
  onModerate
}: {
  post: SpacePost
  isReply: boolean
  onReply?: () => void
  onModerate?: () => void
}) {
  const theme = useTheme()
  return (
    <Tappable
      onLongPress={onModerate}
      growOnHold={!!onModerate}
      style={[
        styles.post,
        isReply && { borderLeftColor: theme.divider, borderLeftWidth: 2, marginLeft: spacing.lg }
      ]}
    >
      <View style={{ alignItems: 'center', flexDirection: 'row' }}>
        <Text style={[type.label, { color: theme.accent, fontSize: 14 }]}>{post.authorName}</Text>
        <Text style={[type.caption, { color: theme.muted, marginLeft: spacing.sm }]}>
          {timeAgo(post.createdAt)} ago
        </Text>
      </View>
      {post.media.length > 0 && (
        <Image
          source={{ uri: `data:${post.media[0].mime};base64,${post.media[0].data}` }}
          style={styles.media}
          contentFit="cover"
        />
      )}
      {post.text ? <Text style={[type.body, { color: theme.text, marginTop: 2 }]}>{post.text}</Text> : null}
      {onReply && (
        <Tappable scaleTo={0.95} onPress={onReply} hitSlop={8} style={{ alignSelf: 'flex-start' }}>
          <Text style={[type.caption, { color: theme.muted, marginTop: spacing.xs }]}>Reply</Text>
        </Tappable>
      )}
    </Tappable>
  )
}

export default function SpaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const theme = useTheme()
  const client = useCoreClient()
  const [space, setSpace] = useState<Space | null>(null)
  const [posts, setPosts] = useState<SpacePost[]>([])
  const [draft, setDraft] = useState('')
  const [replyTo, setReplyTo] = useState<SpacePost | null>(null)
  const [gifPickerOpen, setGifPickerOpen] = useState(false)
  const [moderateTarget, setModerateTarget] = useState<SpacePost | null>(null)
  const list = useRef<FlatList>(null)
  const canModerate = space ? CAN_MODERATE.has(space.myRole) : false

  const threads = useMemo(() => groupThreads(posts), [posts])

  const load = useCallback(async () => {
    try {
      const [all, spacePosts] = await Promise.all([client.listSpaces(), client.getSpacePosts(id)])
      setSpace(all.find((s) => s.id === id) ?? null)
      setPosts(spacePosts)
    } catch {}
  }, [client, id])

  useFocusEffect(
    useCallback(() => {
      load()
    }, [load])
  )

  // Live updates while the space is open.
  useEffect(() => {
    return client.onEvent((event) => {
      if (event.kind === Events.SPACE_POST) {
        const data = event.data as { spaceId: string; post: SpacePost }
        if (data.spaceId === id) {
          setPosts((p) => (p.some((x) => x.id === data.post.id) ? p : [...p, data.post]))
        }
      } else if (event.kind === Events.SPACE_POST_REMOVED) {
        const data = event.data as { spaceId: string; postId: string }
        if (data.spaceId === id) {
          setPosts((p) => p.filter((x) => x.id !== data.postId))
        }
      } else if (event.kind === Events.SPACE_ROLE_UPDATED) {
        const data = event.data as { spaceId: string; myRole: string }
        if (data.spaceId === id) load()
      }
    })
  }, [client, id, load])

  // Android's KeyboardAvoidingView resize doesn't re-scroll a list that was
  // already at the bottom, so the composer/last post ends up hidden behind
  // the keyboard until you manually scroll. Force it back into view
  // whenever the keyboard opens — same fix as chat/[id].tsx.
  useEffect(() => {
    const sub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => list.current?.scrollToEnd({ animated: true })
    )
    return () => sub.remove()
  }, [])

  async function send() {
    const text = draft.trim()
    if (!text) return
    setDraft('')
    const threadId = replyTo ? (replyTo.threadId ?? replyTo.id) : null
    setReplyTo(null)
    try {
      const post = await client.createSpacePost({ spaceId: id, text, threadId })
      setPosts((p) => (p.some((x) => x.id === post.id) ? p : [...p, post]))
    } catch (err: any) {
      Alert.alert('Could not post', err.message)
    }
  }

  async function sendGif(media: { mime: string; data: string }) {
    const threadId = replyTo ? (replyTo.threadId ?? replyTo.id) : null
    setReplyTo(null)
    try {
      const post = await client.createSpacePost({ spaceId: id, text: '', threadId, media: [media] })
      setPosts((p) => (p.some((x) => x.id === post.id) ? p : [...p, post]))
    } catch (err: any) {
      Alert.alert('Could not post', err.message)
    }
  }

  function leave() {
    Alert.alert('Leave space?', 'The space stays on its members’ devices; you just stop replicating it.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: async () => {
          await client.leaveSpace(id).catch(() => {})
          router.back()
        }
      }
    ])
  }

  return (
    <Screen>
      <View style={[styles.header, { borderBottomColor: theme.divider }]}>
        <Tappable onPress={() => router.back()} hitSlop={12}>
          <Text style={{ color: theme.accent, fontSize: 17 }}>‹ Back</Text>
        </Tappable>
        <View style={{ alignItems: 'center', flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 4 }}>
          {space?.private && <Ionicons name="lock-closed-outline" size={14} color={theme.text} />}
          <Text style={[type.label, { color: theme.text, flexShrink: 1 }]} numberOfLines={1}>
            {space ? space.name : '…'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <Tappable
            onPress={() =>
              router.push({ pathname: '/space-members', params: { spaceId: id, spaceName: space?.name ?? '' } })
            }
            hitSlop={8}
          >
            <Text style={{ color: theme.accent, fontSize: 15 }}>Members</Text>
          </Tappable>
          <Tappable
            onPress={() =>
              router.push({ pathname: '/space-invite', params: { spaceId: id, spaceName: space?.name ?? '' } })
            }
            hitSlop={8}
          >
            <Text style={{ color: theme.accent, fontSize: 15 }}>Invite</Text>
          </Tappable>
          <Tappable onPress={leave} hitSlop={8}>
            <Text style={{ color: theme.danger, fontSize: 15 }}>Leave</Text>
          </Tappable>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <FlatList
          ref={list}
          data={threads}
          keyExtractor={(t) => t.root.id}
          renderItem={({ item }) => (
            <View>
              <PostView
                post={item.root}
                isReply={false}
                onReply={() => setReplyTo(item.root)}
                onModerate={canModerate ? () => setModerateTarget(item.root) : undefined}
              />
              {item.replies.map((reply: SpacePost) => (
                <PostView
                  key={reply.id}
                  post={reply}
                  isReply
                  onModerate={canModerate ? () => setModerateTarget(reply) : undefined}
                />
              ))}
            </View>
          )}
          contentContainerStyle={{ flexGrow: 1, paddingVertical: spacing.sm }}
          ListEmptyComponent={
            <EmptyState
              icon="business-outline"
              title="No posts yet"
              hint="Start the first thread."
            />
          }
        />

        {replyTo && (
          <View style={[styles.replyBar, { backgroundColor: theme.card, borderTopColor: theme.divider }]}>
            <Text numberOfLines={1} style={[type.caption, { color: theme.muted, flex: 1 }]}>
              Replying to {replyTo.authorName}: {replyTo.text}
            </Text>
            <Tappable onPress={() => setReplyTo(null)} hitSlop={8}>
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
            placeholder={replyTo ? 'Write a reply…' : 'Start a thread…'}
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
      <ModerationSheet
        visible={!!moderateTarget}
        onClose={() => setModerateTarget(null)}
        title={moderateTarget ? `Post by ${moderateTarget.authorName}` : ''}
        actions={
          moderateTarget
            ? [
                {
                  key: 'remove-post',
                  label: 'Remove post',
                  danger: true,
                  run: async () => {
                    await client.removeSpacePost({ spaceId: id, postId: moderateTarget.id })
                    setPosts((p) => p.filter((x) => x.id !== moderateTarget.id))
                  }
                }
              ]
            : []
        }
      />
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
  post: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  replyBar: {
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs
  },
  send: {
    alignItems: 'center',
    borderRadius: radius.full,
    height: 40,
    justifyContent: 'center',
    width: 40
  }
})
