import { Ionicons } from '@expo/vector-icons'
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useCallback, useState } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'

import type { Contact, Post } from '@peuple/rpc'

import { PostCard } from '../../components/PostCard'
import { ReportSheet } from '../../components/ReportSheet'
import { Tappable } from '../../components/Tappable'
import { Avatar, EmptyState, Screen } from '../../components/ui'
import { useCore, useCoreClient } from '../../core/CoreContext'
import { groupReplies } from '../../core/threads'
import { spacing, type, useTheme } from '../../theme'

// Same client-side-filter-over-getTimeline approach as post/[id].tsx and
// (tabs)/index.tsx — no dedicated RPC, just this person's posts out of the
// merged timeline page. Same tail-window limitation applies (see
// docs/phase-2-ux.md).
const FEED_READ_LIMIT = 200

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const theme = useTheme()
  const { version } = useCore()
  const client = useCoreClient()
  const [contact, setContact] = useState<Contact | null | undefined>(undefined) // undefined = loading
  const [posts, setPosts] = useState<Post[]>([])
  const [replyCounts, setReplyCounts] = useState<Map<string, number>>(new Map())
  const [reportOpen, setReportOpen] = useState(false)

  const load = useCallback(async () => {
    try {
      const [contacts, timeline] = await Promise.all([client.listContacts(), client.getTimeline(FEED_READ_LIMIT)])
      setContact(contacts.find((c) => c.publicKey === id) ?? null)
      const { roots, repliesByRoot } = groupReplies(timeline)
      setPosts(roots.filter((p) => p.author === id))
      setReplyCounts(new Map([...repliesByRoot].map(([rootId, replies]) => [rootId, replies.length])))
    } catch {
      setContact(null)
    }
  }, [client, id])

  useFocusEffect(
    useCallback(() => {
      void version // re-query when the core pushes new data
      load()
    }, [load, version])
  )

  return (
    <Screen>
      <View style={[styles.header, { borderBottomColor: theme.divider }]}>
        <Tappable onPress={() => router.back()} hitSlop={12}>
          <Text style={{ color: theme.accent, fontSize: 17 }}>‹ Back</Text>
        </Tappable>
        <View style={styles.headerCenter}>
          <Avatar name={contact?.name ?? '?'} uri={contact?.avatar} size={28} />
          <Text style={[type.label, { color: theme.text, marginLeft: spacing.sm }]} numberOfLines={1}>
            {contact?.name ?? '…'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <Tappable onPress={() => setReportOpen(true)} hitSlop={8} disabled={!contact}>
            <Ionicons name="flag-outline" size={20} color={contact ? theme.text : theme.muted} />
          </Tappable>
          <Tappable
            onPress={() => router.push({ pathname: '/chat/[id]', params: { id } })}
            hitSlop={8}
            disabled={!contact}
          >
            <Ionicons name="chatbubble-outline" size={20} color={contact ? theme.accent : theme.muted} />
          </Tappable>
        </View>
      </View>
      <ReportSheet publicKey={id ?? null} visible={reportOpen} onClose={() => setReportOpen(false)} />

      {contact === null ? (
        <EmptyState icon="person-outline" title="Person not found" hint="This contact isn't in your list." />
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(p) => p.id}
          renderItem={({ item, index }) => (
            <PostCard post={item} replyCount={replyCounts.get(item.id) ?? 0} index={index} />
          )}
          ListHeaderComponent={
            <View style={styles.profile}>
              <Avatar name={contact?.name ?? '?'} uri={contact?.avatar} size={72} />
              <Text style={[type.heading, { color: theme.text, marginTop: spacing.sm }]}>
                {contact?.name ?? '…'}
              </Text>
              {contact?.about ? (
                <Text
                  style={[
                    type.body,
                    { color: theme.muted, marginTop: spacing.xs, textAlign: 'center' }
                  ]}
                >
                  {contact.about}
                </Text>
              ) : null}
            </View>
          }
          contentContainerStyle={{ paddingBottom: spacing.xl, flexGrow: 1 }}
          ListEmptyComponent={
            contact === undefined ? null : (
              <EmptyState
                icon="newspaper-outline"
                title="No posts yet"
                hint={`${contact?.name ?? 'This person'} hasn't shared anything yet.`}
              />
            )
          }
        />
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  headerCenter: { alignItems: 'center', flex: 1, flexDirection: 'row', justifyContent: 'center' },
  profile: {
    alignItems: 'center',
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md
  }
})
