import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'

import type { SpacePost } from '@peuple/rpc'

import { spacing, type, useTheme } from '../theme'
import { Avatar, timeAgo } from './ui'
import { Tappable } from './Tappable'
import { ReportSheet } from './ReportSheet'

// A Space thread surfaced in Feed. Unlike PostCard, replying here can't go
// through the personal-feed reply flow (a SpacePost lives in that Space's
// shared multi-writer Autobase, not a personal Hypercore) — so the whole
// card is one tap target into the Space's own thread view, which already
// has a correct composer via createSpacePost. See docs/phase-2-ux.md.
export function SpaceFeedCard({
  post,
  spaceId,
  spaceName,
  replyCount = 0,
  index = 0
}: {
  post: SpacePost
  spaceId: string
  spaceName: string
  replyCount?: number
  index?: number
}) {
  const theme = useTheme()
  const [reportOpen, setReportOpen] = useState(false)
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 40).damping(20).springify()}>
      <Tappable
        scaleTo={0.99}
        growOnHold
        onPress={() => router.push({ pathname: '/space/[id]', params: { id: spaceId } })}
        onLongPress={() => setReportOpen(true)}
      >
        <View style={styles.spaceTag}>
          <Ionicons name="business-outline" size={13} color={theme.accent} />
          <Text style={[type.caption, { color: theme.accent, marginLeft: 4, fontWeight: '600' }]}>
            {spaceName}
          </Text>
        </View>
        <View style={styles.header}>
          <Avatar name={post.authorName} size={40} />
          <View style={{ flex: 1, marginLeft: spacing.sm + 2 }}>
            <Text style={[type.label, { color: theme.text }]}>{post.authorName}</Text>
            <Text style={[type.caption, { color: theme.muted }]}>{timeAgo(post.createdAt)} ago</Text>
          </View>
        </View>
        <Text style={[type.body, { color: theme.text, marginTop: spacing.xs, paddingHorizontal: spacing.md }]}>
          {post.text}
        </Text>
        <View style={styles.replyRow}>
          <Ionicons name="chatbubble-outline" size={16} color={theme.muted} />
          <Text style={[type.caption, { color: theme.muted, marginLeft: spacing.xs }]}>
            {replyCount > 0 ? `${replyCount} ${replyCount === 1 ? 'reply' : 'replies'}` : 'No replies yet'}
          </Text>
        </View>
      </Tappable>
      <ReportSheet
        publicKey={post.author}
        contextId={post.id}
        visible={reportOpen}
        onClose={() => setReportOpen(false)}
      />
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs
  },
  replyRow: {
    alignItems: 'center',
    flexDirection: 'row',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs
  },
  spaceTag: {
    alignItems: 'center',
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm
  }
})
