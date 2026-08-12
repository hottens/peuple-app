import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Animated, {
  FadeInDown,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  Extrapolation,
  type SharedValue
} from 'react-native-reanimated'

import type { Post } from '@peuple/rpc'

import { useCoreClient } from '../core/CoreContext'
import { radius, spacing, type, useTheme } from '../theme'
import { Avatar, timeAgo } from './ui'
import { Tappable } from './Tappable'
import { ReportSheet } from './ReportSheet'

const thumbCache = new Map<string, string>()

function useMediaUri(post: Post, index: number) {
  const client = useCoreClient()
  const media = post.media[index]
  const cacheKey = `${post.id}/${index}`
  const [uri, setUri] = useState<string | null>(thumbCache.get(cacheKey) ?? null)
  const isVideo = media.mime.startsWith('video/')

  useEffect(() => {
    if (uri || isVideo) return
    let cancelled = false
    client
      .getMedia({ author: post.author, feedId: post.feedId, blob: media.blob })
      .then(({ data }) => {
        if (cancelled) return
        const dataUri = `data:${media.mime};base64,${data}`
        thumbCache.set(cacheKey, dataUri)
        setUri(dataUri)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [uri, isVideo, cacheKey, client, media, post])

  return { uri, isVideo }
}

function MediaTile({ post, index, width }: { post: Post; index: number; width: number }) {
  const theme = useTheme()
  const { uri, isVideo } = useMediaUri(post, index)
  const media = post.media[index]

  return (
    <Tappable
      scaleTo={0.98}
      onPress={() =>
        router.push({
          pathname: '/media',
          params: {
            author: post.author,
            feedId: String(post.feedId),
            blob: JSON.stringify(media.blob),
            mime: media.mime
          }
        })
      }
      style={[styles.tile, { width, backgroundColor: theme.border }]}
    >
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      ) : (
        <Ionicons name={isVideo ? 'play-circle-outline' : 'image-outline'} size={30} color={theme.muted} />
      )}
      {isVideo && uri && (
        <View style={styles.playBadge}>
          <Ionicons name="play" size={18} color="#fff" />
        </View>
      )}
    </Tappable>
  )
}

function CarouselDots({ count, scrollX, width }: { count: number; scrollX: SharedValue<number>; width: number }) {
  const theme = useTheme()
  return (
    <View style={styles.dots}>
      {Array.from({ length: count }).map((_, i) => (
        <Dot key={i} index={i} scrollX={scrollX} width={width} color={theme.accent} inactive={theme.border} />
      ))}
    </View>
  )
}

function Dot({
  index,
  scrollX,
  width,
  color,
  inactive
}: {
  index: number
  scrollX: SharedValue<number>
  width: number
  color: string
  inactive: string
}) {
  const style = useAnimatedStyle(() => {
    const pos = scrollX.value / width
    const scale = interpolate(pos, [index - 1, index, index + 1], [1, 1.4, 1], Extrapolation.CLAMP)
    const opacity = interpolate(pos, [index - 1, index, index + 1], [0.5, 1, 0.5], Extrapolation.CLAMP)
    return { transform: [{ scale }], opacity }
  })
  return <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />
}

function MediaCarousel({ post }: { post: Post }) {
  const { width } = useWindowDimensions()
  const scrollX = useSharedValue(0)
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.value = e.contentOffset.x
  })

  if (post.media.length === 1) {
    return (
      <View style={{ marginTop: spacing.sm }}>
        <MediaTile post={post} index={0} width={width} />
      </View>
    )
  }

  return (
    <View style={{ marginTop: spacing.sm }}>
      <Animated.ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {post.media.map((_, i) => (
          <MediaTile key={i} post={post} index={i} width={width} />
        ))}
      </Animated.ScrollView>
      <CarouselDots count={post.media.length} scrollX={scrollX} width={width} />
    </View>
  )
}

export function PostCard({ post, replyCount = 0, index = 0 }: { post: Post; replyCount?: number; index?: number }) {
  const theme = useTheme()
  const [reportOpen, setReportOpen] = useState(false)
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 40).damping(20).springify()}>
      <Tappable growOnHold onLongPress={() => setReportOpen(true)} style={styles.header}>
        <Avatar name={post.authorName} size={40} />
        <View style={{ flex: 1, marginLeft: spacing.sm + 2 }}>
          <Text style={[type.label, { color: theme.text }]}>{post.authorName}</Text>
          <Text style={[type.caption, { color: theme.muted }]}>{timeAgo(post.createdAt)} ago</Text>
        </View>
        {post.subscribed && (
          <View style={[styles.tag, { backgroundColor: 'rgba(212, 167, 44, 0.24)' }]}>
            <Text style={[type.caption, { color: theme.accent2Text }]}>Subscribed</Text>
          </View>
        )}
      </Tappable>
      <ReportSheet
        publicKey={post.author}
        contextId={post.id}
        visible={reportOpen}
        onClose={() => setReportOpen(false)}
      />
      {post.text ? (
        <Text style={[type.body, { color: theme.text, marginTop: spacing.xs, paddingHorizontal: spacing.md }]}>
          {post.text}
        </Text>
      ) : null}
      {post.media.length > 0 && <MediaCarousel post={post} />}
      <Tappable
        scaleTo={0.98}
        onPress={() => router.push({ pathname: '/post/[id]', params: { id: post.id } })}
        style={styles.replyRow}
      >
        <Ionicons name="chatbubble-outline" size={16} color={theme.muted} />
        <Text style={[type.caption, { color: theme.muted, marginLeft: spacing.xs }]}>
          {replyCount > 0 ? `${replyCount} ${replyCount === 1 ? 'reply' : 'replies'}` : 'Reply'}
        </Text>
      </Tappable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  dot: {
    borderRadius: radius.full,
    height: 6,
    marginHorizontal: 3,
    width: 6
  },
  dots: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing.sm
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs
  },
  playBadge: {
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: radius.full,
    height: 44,
    justifyContent: 'center',
    position: 'absolute',
    width: 44
  },
  replyRow: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs
  },
  tag: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2
  },
  tile: {
    alignItems: 'center',
    aspectRatio: 1,
    justifyContent: 'center',
    overflow: 'hidden'
  }
})
