import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useCallback, useState } from 'react'
import { Alert, FlatList, Share, Text, View } from 'react-native'

import type { Contact } from '@peuple/rpc'

import { Avatar, Button, Divider, EmptyState, ListRow, Screen, Title } from '../components/ui'
import { Tappable } from '../components/Tappable'
import { useCoreClient } from '../core/CoreContext'
import { spacing, type, useTheme } from '../theme'

const AVATAR_SIZE = 44
const ROW_INSET = AVATAR_SIZE + spacing.sm + 4 + spacing.md

export default function SpaceInviteScreen() {
  const { spaceId, spaceName } = useLocalSearchParams<{ spaceId: string; spaceName?: string }>()
  const theme = useTheme()
  const client = useCoreClient()
  const [contacts, setContacts] = useState<Contact[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)

  useFocusEffect(
    useCallback(() => {
      client.listContacts().then(setContacts).catch(() => {})
    }, [client])
  )

  function toggle(publicKey: string) {
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(publicKey)) next.delete(publicKey)
      else next.add(publicKey)
      return next
    })
  }

  async function send() {
    if (selected.size === 0) return
    setBusy(true)
    try {
      await client.inviteContactsToSpace(spaceId, [...selected])
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
      router.back()
    } catch (err: any) {
      Alert.alert('Could not send invite', err.message)
    } finally {
      setBusy(false)
    }
  }

  async function shareLink() {
    try {
      const { invite } = await client.spaceInvite(spaceId)
      await Share.share({ message: invite })
    } catch (err: any) {
      Alert.alert('Could not create invite', err.message)
    }
  }

  return (
    <Screen>
      <Title>Invite to {spaceName || 'space'}</Title>
      <FlatList
        data={contacts}
        keyExtractor={(c) => c.publicKey}
        renderItem={({ item, index }) => (
          <ListRow
            index={index}
            onPress={() => toggle(item.publicKey)}
            leading={<Avatar name={item.name} uri={item.avatar} size={AVATAR_SIZE} />}
            title={item.name}
            trailing={
              <Ionicons
                name={selected.has(item.publicKey) ? 'checkmark-circle' : 'ellipse-outline'}
                size={24}
                color={selected.has(item.publicKey) ? theme.accent : theme.muted}
              />
            }
          />
        )}
        ItemSeparatorComponent={() => <Divider inset={ROW_INSET} />}
        contentContainerStyle={{ flexGrow: 1 }}
        ListEmptyComponent={
          <EmptyState
            icon="people-outline"
            title="No contacts yet"
            hint="Add contacts first, then invite them to this space directly."
          />
        }
      />
      <View style={{ paddingBottom: spacing.md }}>
        <Button
          label={selected.size > 0 ? `Send invite (${selected.size})` : 'Send invite'}
          onPress={send}
          disabled={selected.size === 0}
          loading={busy}
        />
        <Tappable scaleTo={0.98} onPress={shareLink} style={{ alignItems: 'center', paddingVertical: spacing.sm }}>
          <Text style={[type.caption, { color: theme.accent }]}>Or share invite link instead</Text>
        </Tappable>
        <Button label="Cancel" variant="ghost" onPress={() => router.back()} />
      </View>
    </Screen>
  )
}
