import { Ionicons } from '@expo/vector-icons'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'

import type { Chat } from '@peuple/rpc'

import {
  Avatar,
  Divider,
  EmptyState,
  ListRow,
  Screen,
  SegmentedToggle,
  TextField,
  Title,
  timeAgo
} from '../../components/ui'
import { useCore, useCoreClient } from '../../core/CoreContext'
import { radius, spacing, type, useTheme } from '../../theme'

type ChatFilter = 'all' | 'unread'

const AVATAR_SIZE = 46
const ROW_INSET = AVATAR_SIZE + spacing.sm + 4 + spacing.md

function ChatRow({ chat, index }: { chat: Chat; index: number }) {
  const theme = useTheme()
  const last = chat.lastMessage
  return (
    <ListRow
      index={index}
      onPress={() => router.push({ pathname: '/chat/[id]', params: { id: chat.contact.publicKey } })}
      leading={<Avatar name={chat.contact.name} uri={chat.contact.avatar} size={AVATAR_SIZE} />}
      title={chat.contact.name}
      subtitle={last ? last.text : 'Say bonjour'}
      trailing={
        <View style={{ alignItems: 'flex-end' }}>
          {last && <Text style={[type.caption, { color: theme.muted }]}>{timeAgo(last.sentAt)}</Text>}
          {chat.unread > 0 && (
            <View
              style={{
                alignItems: 'center',
                backgroundColor: theme.accent,
                borderRadius: radius.full,
                justifyContent: 'center',
                marginTop: spacing.xs,
                minWidth: 22,
                paddingHorizontal: 6,
                paddingVertical: 2
              }}
            >
              <Text style={{ color: theme.accentText, fontSize: 12, fontWeight: '700' }}>{chat.unread}</Text>
            </View>
          )}
        </View>
      }
    />
  )
}

export default function ChatsScreen() {
  const theme = useTheme()
  const { version } = useCore()
  const client = useCoreClient()
  const [chats, setChats] = useState<Chat[]>([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<ChatFilter>('all')

  useFocusEffect(
    useCallback(() => {
      void version // re-query when the core pushes new data
      client.listChats().then(setChats).catch(() => {})
    }, [client, version])
  )

  // "Filters for people, content": one search across contact name (people)
  // and last-message text (content), plus a quick Unread chip — mirrors the
  // same pattern on the Peuple tab.
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return chats
      .filter((c) => filter !== 'unread' || c.unread > 0)
      .filter(
        (c) =>
          !q ||
          c.contact.name.toLowerCase().includes(q) ||
          (c.lastMessage?.text.toLowerCase().includes(q) ?? false)
      )
  }, [chats, search, filter])

  return (
    <Screen>
      <Title>Chats</Title>
      <View style={[styles.searchBar, { backgroundColor: theme.card }]}>
        <Ionicons name="search-outline" size={16} color={theme.muted} />
        <TextField
          placeholder="Search chats"
          value={search}
          onChangeText={setSearch}
          style={{ flex: 1, marginHorizontal: spacing.sm, minHeight: 32, borderWidth: 0 }}
        />
      </View>
      <View style={styles.filterRow}>
        <SegmentedToggle
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All' },
            { value: 'unread', label: 'Unread' }
          ]}
        />
      </View>
      <FlatList
        data={visible}
        keyExtractor={(c) => c.contact.publicKey}
        renderItem={({ item, index }) => <ChatRow chat={item} index={index} />}
        ItemSeparatorComponent={() => <Divider inset={ROW_INSET} />}
        contentContainerStyle={{ flexGrow: 1 }}
        ListEmptyComponent={
          <EmptyState
            icon="chatbubble-outline"
            title={chats.length === 0 ? 'No conversations' : 'No matches'}
            hint={
              chats.length === 0
                ? 'DMs are end-to-end encrypted and travel peer-to-peer. Add a contact to start one.'
                : 'Try a different search or switch back to All.'
            }
          />
        }
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  filterRow: {
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.md
  },
  searchBar: {
    alignItems: 'center',
    borderRadius: radius.md,
    flexDirection: 'row',
    marginBottom: spacing.sm,
    marginHorizontal: spacing.md,
    paddingHorizontal: spacing.md
  }
})
