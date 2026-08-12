import { Ionicons } from '@expo/vector-icons'
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useCallback, useState } from 'react'
import { FlatList, Text, View } from 'react-native'

import type { Role, Space, SpaceMember } from '@peuple/rpc'

import { Button, Divider, EmptyState, ListRow, Screen, Title } from '../components/ui'
import { ModerationSheet, type ModerationAction } from '../components/ModerationSheet'
import { useCoreClient } from '../core/CoreContext'
import { radius, spacing, useTheme } from '../theme'

const BADGE_SIZE = 40
const ROW_INSET = BADGE_SIZE + spacing.sm + 4 + spacing.md

const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner',
  admin: 'Admin',
  moderator: 'Moderator',
  trusted: 'Trusted',
  member: 'Member',
  guest: 'Guest (read-only)',
  banned: 'Banned'
}

// What each role is allowed to hand out, per core/lib/spaces.js's apply():
// owner/admin can promote or demote anyone below their own rank; moderators
// only get a narrower "ban" power. This list is UX only — the actual
// authorization is enforced server-side and silently drops anything not
// permitted, so getting this wrong here is a bad button, not a security gap.
function assignableRoles(myRole: Role): Role[] {
  if (myRole === 'owner') return ['admin', 'moderator', 'trusted', 'member', 'guest', 'banned']
  if (myRole === 'admin') return ['moderator', 'trusted', 'member', 'guest', 'banned']
  if (myRole === 'moderator') return ['banned']
  return []
}

function short(pubkey: string): string {
  return `${pubkey.slice(0, 6)}…${pubkey.slice(-4)}`
}

function MemberRow({
  member,
  index,
  canAct,
  onPress
}: {
  member: SpaceMember
  index: number
  canAct: boolean
  onPress: () => void
}) {
  const theme = useTheme()
  return (
    <ListRow
      index={index}
      onPress={canAct ? onPress : undefined}
      leading={
        <View
          style={{
            width: BADGE_SIZE,
            height: BADGE_SIZE,
            borderRadius: radius.full,
            backgroundColor: theme.accent,
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <Text style={{ color: theme.accentText, fontWeight: '700' }}>
            {(member.authorName || member.pubkey).charAt(0).toUpperCase()}
          </Text>
        </View>
      }
      title={member.authorName || short(member.pubkey)}
      subtitle={`${ROLE_LABELS[member.role]}${member.authorName ? ` · ${short(member.pubkey)}` : ''}`}
      trailing={canAct ? <Ionicons name="chevron-forward" size={18} color={theme.muted} /> : undefined}
    />
  )
}

export default function SpaceMembersScreen() {
  const { spaceId, spaceName } = useLocalSearchParams<{ spaceId: string; spaceName?: string }>()
  const client = useCoreClient()
  const [space, setSpace] = useState<Space | null>(null)
  const [members, setMembers] = useState<SpaceMember[]>([])
  const [target, setTarget] = useState<SpaceMember | null>(null)

  const load = useCallback(async () => {
    try {
      const [spaces, list] = await Promise.all([client.listSpaces(), client.listSpaceMembers(spaceId)])
      setSpace(spaces.find((s) => s.id === spaceId) ?? null)
      setMembers(list)
    } catch {}
  }, [client, spaceId])

  useFocusEffect(
    useCallback(() => {
      load()
    }, [load])
  )

  const myRole = space?.myRole ?? 'member'
  const options = assignableRoles(myRole)

  function actionsFor(member: SpaceMember): ModerationAction[] {
    // Can't act on yourself or on anyone whose role you're not permitted to
    // touch — mirrors apply()'s rank check so the sheet doesn't offer
    // buttons that would just get silently dropped.
    if (member.pubkey === space?.myPubkey) return []
    return options
      .filter((role) => role !== member.role)
      .map((role) => ({
        key: role,
        label: role === 'banned' ? 'Ban from space' : `Set as ${ROLE_LABELS[role]}`,
        danger: role === 'banned',
        run: async () => {
          await client.setSpaceRole({ spaceId, target: member.pubkey, role })
          await load()
        }
      }))
  }

  return (
    <Screen>
      <Title>Members{spaceName ? ` · ${spaceName}` : ''}</Title>
      <FlatList
        data={members}
        keyExtractor={(m) => m.pubkey}
        renderItem={({ item, index }) => (
          <MemberRow
            member={item}
            index={index}
            canAct={actionsFor(item).length > 0}
            onPress={() => setTarget(item)}
          />
        )}
        ItemSeparatorComponent={() => <Divider inset={ROW_INSET} />}
        contentContainerStyle={{ flexGrow: 1 }}
        ListEmptyComponent={
          <EmptyState icon="people-outline" title="No members yet" hint="Members show up here once they post." />
        }
      />
      <ModerationSheet
        visible={!!target}
        onClose={() => setTarget(null)}
        title={target ? `Change role — ${target.authorName || short(target.pubkey)}` : ''}
        actions={target ? actionsFor(target) : []}
      />
      <View style={{ paddingBottom: spacing.md }}>
        <Button label="Close" variant="ghost" onPress={() => router.back()} />
      </View>
    </Screen>
  )
}
