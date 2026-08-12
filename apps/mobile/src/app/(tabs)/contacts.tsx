import { Ionicons } from '@expo/vector-icons'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native'

import type { Chat, Contact } from '@peuple/rpc'

import {
  Avatar,
  Button,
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
import { radius, spacing, useTheme } from '../../theme'

type PeopleFilter = 'all' | 'unread'

const AVATAR_SIZE = 46
const ROW_INSET = AVATAR_SIZE + spacing.sm + 4 + spacing.md

function ContactRow({
  contact,
  index,
  unread,
  onRemove
}: {
  contact: Contact
  index: number
  unread: number
  onRemove: () => void
}) {
  const theme = useTheme()
  return (
    <ListRow
      index={index}
      onPress={() => router.push({ pathname: '/person/[id]', params: { id: contact.publicKey } })}
      onLongPress={() =>
        Alert.alert(
          `Remove ${contact.name}?`,
          'They lose access to everything you share from now on — your feed key is rotated.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Remove', style: 'destructive', onPress: onRemove }
          ]
        )
      }
      leading={<Avatar name={contact.name} uri={contact.avatar} size={AVATAR_SIZE} />}
      title={contact.name}
      subtitle={contact.about || `Added ${timeAgo(contact.addedAt)} ago`}
      trailing={
        unread > 0 ? (
          <View
            style={{
              alignItems: 'center',
              backgroundColor: theme.accent,
              borderRadius: radius.full,
              justifyContent: 'center',
              minWidth: 22,
              paddingHorizontal: 6,
              paddingVertical: 2
            }}
          >
            <Text style={{ color: theme.accentText, fontSize: 12, fontWeight: '700' }}>{unread}</Text>
          </View>
        ) : undefined
      }
    />
  )
}

export default function ContactsScreen() {
  const theme = useTheme()
  const { version } = useCore()
  const client = useCoreClient()
  const [contacts, setContacts] = useState<Contact[]>([])
  const [chats, setChats] = useState<Chat[]>([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<PeopleFilter>('all')

  const load = useCallback(() => {
    Promise.all([client.listContacts(), client.listChats()])
      .then(([cs, chs]) => {
        setContacts(cs)
        setChats(chs)
      })
      .catch(() => {})
  }, [client])

  useFocusEffect(
    useCallback(() => {
      void version // re-query when the core pushes new data
      load()
    }, [load, version])
  )

  const unreadByContact = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of chats) m.set(c.contact.publicKey, c.unread)
    return m
  }, [chats])

  // "Filters for people, content": search matches name (people) and bio
  // (the contacts' analog of message content), plus an Unread chip mirroring
  // the one on Chats — same idea, applied to whoever has pending DMs.
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return contacts
      .filter((c) => filter !== 'unread' || (unreadByContact.get(c.publicKey) ?? 0) > 0)
      .filter(
        (c) => !q || c.name.toLowerCase().includes(q) || (c.about ?? '').toLowerCase().includes(q)
      )
  }, [contacts, search, filter, unreadByContact])

  return (
    <Screen>
      <Title>Peuple</Title>
      <View style={[styles.searchBar, { backgroundColor: theme.card }]}>
        <Ionicons name="search-outline" size={16} color={theme.muted} />
        <TextField
          placeholder="Search people"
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
        keyExtractor={(c) => c.publicKey}
        renderItem={({ item, index }) => (
          <ContactRow
            contact={item}
            index={index}
            unread={unreadByContact.get(item.publicKey) ?? 0}
            onRemove={async () => {
              await client.removeContact(item.publicKey)
              load()
            }}
          />
        )}
        ItemSeparatorComponent={() => <Divider inset={ROW_INSET} />}
        contentContainerStyle={{ flexGrow: 1 }}
        ListEmptyComponent={
          <EmptyState
            icon="people-outline"
            title={contacts.length === 0 ? 'No contacts yet' : 'No matches'}
            hint={
              contacts.length === 0
                ? 'Only people you add can see your content or message you. Trade QR codes in person or over a call you trust.'
                : 'Try a different search or switch back to All.'
            }
          />
        }
      />
      <View style={{ paddingBottom: spacing.md }}>
        <Button label="Add contact" onPress={() => router.push('/add-contact')} />
      </View>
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
