import { router, useFocusEffect } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { RefreshControl, StyleSheet, Text, View } from 'react-native'
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue
} from 'react-native-reanimated'

import type { Post, SpacePost } from '@peuple/rpc'

import { PostCard } from '../../components/PostCard'
import { SpaceFeedCard } from '../../components/SpaceFeedCard'
import { Tappable } from '../../components/Tappable'
import { Button, Divider, EmptyState, Screen } from '../../components/ui'
import { useCore, useCoreClient } from '../../core/CoreContext'
import { groupReplies } from '../../core/threads'
import { radius, spacing, type, useTheme } from '../../theme'

type SortMode = 'recent' | 'hot'

type FeedItem =
  | { kind: 'post'; post: Post; replyCount: number }
  | { kind: 'space'; post: SpacePost; spaceId: string; spaceName: string; replyCount: number }

interface SpaceGroup {
  spaceId: string
  spaceName: string
  posts: SpacePost[]
}

// Recent tail per joined Space, kept proportionate to Feed's own 50-post
// personal budget — this is a local-replicated read (Spaces.posts() only
// touches the on-device Autobase view), not a network fetch.
const SPACE_FEED_LIMIT = 30

// Heat is a transparent, local formula over data already on-device (post +
// reply timestamps) — not a server-side ranking, since there's no server to
// rank against. Each pulse (the post itself, then each reply) contributes a
// unit of heat that halves every HEAT_HALF_LIFE_MS without further activity,
// so a burst of replies rises and then cools back down on its own. Applies
// uniformly to personal posts and Space threads.
const HEAT_HALF_LIFE_MS = 6 * 60 * 60 * 1000 // 6h

function heatOf(pulseTimestamps: number[], now: number): number {
  return pulseTimestamps.reduce(
    (sum, t) => sum + Math.pow(0.5, Math.max(0, now - t) / HEAT_HALF_LIFE_MS),
    0
  )
}

function SortToggle({ mode, onChange }: { mode: SortMode; onChange: (mode: SortMode) => void }) {
  const theme = useTheme()
  return (
    <View style={[styles.toggle, { backgroundColor: theme.card }]}>
      {(['recent', 'hot'] as const).map((m) => (
        <Tappable
          key={m}
          haptic
          onPress={() => onChange(m)}
          style={[styles.toggleSeg, mode === m && { backgroundColor: theme.accent }]}
        >
          <Text style={[type.caption, { color: mode === m ? theme.accentText : theme.muted, fontWeight: '600' }]}>
            {m === 'recent' ? 'Recent' : 'Hot'}
          </Text>
        </Tappable>
      ))}
    </View>
  )
}

export default function FeedScreen() {
  const theme = useTheme()
  const { version } = useCore()
  const client = useCoreClient()
  const [posts, setPosts] = useState<Post[]>([])
  const [spaceGroups, setSpaceGroups] = useState<SpaceGroup[]>([])
  const [refreshing, setRefreshing] = useState(false)
  const [sortMode, setSortMode] = useState<SortMode>('hot')
  // Heat decay is anchored to when we last fetched, not a live clock — the
  // feed already only recomputes on focus/push, so this matches that cadence
  // and keeps the sort a pure function of state (no Date.now() in render).
  const [loadedAt, setLoadedAt] = useState(() => Date.now())
  const scrollY = useSharedValue(0)

  const load = useCallback(async () => {
    try {
      const [timeline, spaces] = await Promise.all([client.getTimeline(50), client.listSpaces()])
      const spacePosts = await Promise.all(
        spaces.map((s) => client.getSpacePosts(s.id, SPACE_FEED_LIMIT).catch(() => []))
      )
      setPosts(timeline)
      setSpaceGroups(spaces.map((s, i) => ({ spaceId: s.id, spaceName: s.name, posts: spacePosts[i] })))
      setLoadedAt(Date.now())
    } catch {}
  }, [client])

  useFocusEffect(
    useCallback(() => {
      void version // re-query when the core pushes new data
      load()
    }, [load, version])
  )

  // Replies (personal or Space) carry a threadId and live only in their own
  // thread screen — the main feed stays root-items-only so recency/heat
  // ordering isn't disrupted by comment activity (Instagram-style, not
  // forum-style like a Space's own view). Space threads keep their own
  // SpacePost type and route taps back to /space/[id] rather than being
  // coerced into Post — a reply to a SpacePost has to go through
  // createSpacePost to reach the other Space members; funneling it through
  // the personal-post reply flow would silently write it nowhere they'd
  // ever see it. See docs/phase-2-ux.md.
  const items = useMemo(() => {
    const { roots: postRoots, repliesByRoot: postReplies } = groupReplies(posts)
    const repliesByRootAll = new Map<string, number[]>()
    for (const [rootId, replies] of postReplies) {
      repliesByRootAll.set(rootId, replies.map((r) => r.createdAt))
    }

    const postItems: FeedItem[] = postRoots.map((post) => ({
      kind: 'post',
      post,
      replyCount: postReplies.get(post.id)?.length ?? 0
    }))

    const spaceItems: FeedItem[] = spaceGroups.flatMap(({ spaceId, spaceName, posts: spacePosts }) => {
      const { roots, repliesByRoot } = groupReplies(spacePosts)
      for (const [rootId, replies] of repliesByRoot) {
        repliesByRootAll.set(rootId, replies.map((r) => r.createdAt))
      }
      return roots.map((post) => ({
        kind: 'space' as const,
        post,
        spaceId,
        spaceName,
        replyCount: repliesByRoot.get(post.id)?.length ?? 0
      }))
    })

    const all = [...postItems, ...spaceItems]
    if (sortMode !== 'hot') return all.sort((a, b) => b.post.createdAt - a.post.createdAt)

    const heatById = new Map(
      all.map((item) => [
        item.post.id,
        heatOf([item.post.createdAt, ...(repliesByRootAll.get(item.post.id) ?? [])], loadedAt)
      ])
    )
    return [...all].sort((a, b) => (heatById.get(b.post.id) ?? 0) - (heatById.get(a.post.id) ?? 0))
  }, [posts, spaceGroups, sortMode, loadedAt])

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y
  })

  const titleStyle = useAnimatedStyle(() => {
    const scale = interpolate(scrollY.value, [0, 80], [1, 0.86], Extrapolation.CLAMP)
    return { transform: [{ scale }, { translateX: (1 - scale) * -44 }] }
  })

  const headerDividerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, 24], [0, 1], Extrapolation.CLAMP)
  }))

  return (
    <Screen>
      <View style={styles.header}>
        <Animated.Text style={[type.title, { color: theme.text }, titleStyle]}>Feed</Animated.Text>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: spacing.sm }}>
          <SortToggle mode={sortMode} onChange={setSortMode} />
          <Tappable
            haptic
            onPress={() => router.push('/compose')}
            style={[styles.compose, { backgroundColor: theme.accent }]}
          >
            <Text style={{ color: theme.accentText, fontSize: 24, marginTop: -2 }}>+</Text>
          </Tappable>
        </View>
      </View>
      <Animated.View style={[styles.headerDivider, { backgroundColor: theme.divider }, headerDividerStyle]} />
      <Animated.FlatList
        data={items}
        keyExtractor={(item: FeedItem) => item.post.id}
        onScroll={onScroll}
        scrollEventThrottle={16}
        renderItem={({ item, index }: { item: FeedItem; index: number }) =>
          item.kind === 'post' ? (
            <PostCard post={item.post} replyCount={item.replyCount} index={index} />
          ) : (
            <SpaceFeedCard
              post={item.post}
              spaceId={item.spaceId}
              spaceName={item.spaceName}
              replyCount={item.replyCount}
              index={index}
            />
          )
        }
        ItemSeparatorComponent={() => (
          <View style={{ paddingVertical: spacing.md }}>
            <Divider />
          </View>
        )}
        contentContainerStyle={{ paddingTop: spacing.sm, paddingBottom: spacing.xl, flexGrow: 1 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={theme.muted}
            onRefresh={async () => {
              setRefreshing(true)
              await load()
              setRefreshing(false)
            }}
          />
        }
        ListEmptyComponent={
          <View style={{ flex: 1 }}>
            <EmptyState
              icon="newspaper-outline"
              title="Nothing here yet"
              hint="Share something, or add people to see what they share with you."
            />
            <View style={{ paddingBottom: spacing.xl }}>
              <Button label="Add your first contact" onPress={() => router.push('/add-contact')} />
            </View>
          </View>
        }
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  compose: {
    alignItems: 'center',
    borderRadius: radius.full,
    height: 40,
    justifyContent: 'center',
    width: 40
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  headerDivider: {
    height: StyleSheet.hairlineWidth
  },
  toggle: {
    borderRadius: radius.full,
    flexDirection: 'row',
    overflow: 'hidden'
  },
  toggleSeg: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6
  }
})
