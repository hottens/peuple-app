import { Ionicons } from '@expo/vector-icons'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'

import type { Space, SpaceInvite } from '@peuple/rpc'

import { Divider, EmptyState, ListRow, Screen, Title } from '../../components/ui'
import { Tappable } from '../../components/Tappable'
import { useCore, useCoreClient } from '../../core/CoreContext'
import { radius, spacing, type, useTheme } from '../../theme'

const ICON_SIZE = 44
const ROW_INSET = ICON_SIZE + spacing.sm + 4 + spacing.md

// Only surface a role suffix for roles that mean something beyond the
// default — 'member' is the baseline everyone starts at, not worth a label.
const ROLE_SUFFIX: Partial<Record<Space['myRole'], string>> = {
  owner: ' · you own this',
  admin: ' · you admin',
  moderator: ' · you moderate',
  guest: ' · read-only',
  banned: ' · banned'
}

function SpaceRow({ space, index }: { space: Space; index: number }) {
  const theme = useTheme()
  return (
    <ListRow
      index={index}
      onPress={() => router.push({ pathname: '/space/[id]', params: { id: space.id } })}
      leading={
        <View style={{ width: ICON_SIZE, height: ICON_SIZE, borderRadius: radius.full, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={space.private ? 'lock-closed-outline' : 'globe-outline'} size={18} color={theme.accentText} />
        </View>
      }
      title={space.name}
      subtitle={`${space.private ? 'Private space' : 'Public space'}${ROLE_SUFFIX[space.myRole] ?? ''}`}
      trailing={
        space.posts > 0 ? (
          <Text style={[type.caption, { color: theme.muted }]}>{space.posts} posts</Text>
        ) : undefined
      }
    />
  )
}

function InviteRow({
  invite,
  index,
  onRespond
}: {
  invite: SpaceInvite
  index: number
  onRespond: (id: string, accept: boolean) => void
}) {
  const theme = useTheme()
  return (
    <ListRow
      index={index}
      leading={
        <View style={{ width: ICON_SIZE, height: ICON_SIZE, borderRadius: radius.full, backgroundColor: theme.accent2, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={invite.private ? 'lock-closed-outline' : 'globe-outline'} size={18} color={theme.accent2Text} />
        </View>
      }
      title={invite.spaceName}
      subtitle={`Invited by ${invite.fromName}`}
      trailing={
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Tappable
            haptic
            scaleTo={0.85}
            onPress={() => onRespond(invite.id, false)}
            style={[styles.respondButton, { backgroundColor: theme.bg }]}
          >
            <Ionicons name="close" size={18} color={theme.danger} />
          </Tappable>
          <Tappable
            haptic
            scaleTo={0.85}
            onPress={() => onRespond(invite.id, true)}
            style={[styles.respondButton, { backgroundColor: theme.accent }]}
          >
            <Ionicons name="checkmark" size={18} color={theme.accentText} />
          </Tappable>
        </View>
      }
    />
  )
}

export default function SpacesScreen() {
  const theme = useTheme()
  const { version, spaceInvites, refreshSpaceInvites } = useCore()
  const client = useCoreClient()
  const [spaces, setSpaces] = useState<Space[]>([])

  useFocusEffect(
    useCallback(() => {
      void version // re-query when the core pushes new data
      client.listSpaces().then(setSpaces).catch(() => {})
    }, [client, version])
  )

  async function respond(id: string, accept: boolean) {
    try {
      await client.respondSpaceInvite(id, accept)
      await refreshSpaceInvites()
      if (accept) client.listSpaces().then(setSpaces).catch(() => {})
    } catch {}
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Title>Spaces</Title>
        <Tappable
          haptic
          onPress={() => router.push('/space-new')}
          style={[styles.newButton, { backgroundColor: theme.accent }]}
        >
          <Text style={{ color: theme.accentText, fontSize: 24, lineHeight: 26 }}>+</Text>
        </Tappable>
      </View>
      <FlatList
        data={spaces}
        keyExtractor={(s) => s.id}
        renderItem={({ item, index }) => <SpaceRow space={item} index={spaceInvites.length + index} />}
        ItemSeparatorComponent={() => <Divider inset={ROW_INSET} />}
        contentContainerStyle={{ flexGrow: 1 }}
        ListHeaderComponent={
          spaceInvites.length > 0 ? (
            <View>
              {spaceInvites.map((invite, index) => (
                <View key={invite.id}>
                  <InviteRow invite={invite} index={index} onRespond={respond} />
                  <Divider inset={ROW_INSET} />
                </View>
              ))}
            </View>
          ) : null
        }
        ListEmptyComponent={
          spaceInvites.length === 0 ? (
            <EmptyState
              icon="business-outline"
              title="No spaces yet"
              hint="Spaces are shared forums that live on their members' devices. Create one or join with an invite."
            />
          ) : null
        }
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingRight: spacing.md
  },
  newButton: {
    alignItems: 'center',
    borderRadius: radius.full,
    height: 40,
    justifyContent: 'center',
    width: 40
  },
  respondButton: {
    alignItems: 'center',
    borderRadius: radius.full,
    height: 32,
    justifyContent: 'center',
    width: 32
  }
})
