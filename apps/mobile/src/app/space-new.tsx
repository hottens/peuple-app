import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { useState } from 'react'
import { Alert, ScrollView, Switch, Text, View } from 'react-native'

import { Button, Card, Screen, TextField, Title } from '../components/ui'
import { Tappable } from '../components/Tappable'
import { useCoreClient } from '../core/CoreContext'
import { spacing, type, useTheme } from '../theme'

export default function SpaceNewScreen() {
  const theme = useTheme()
  const client = useCoreClient()
  const [mode, setMode] = useState<'create' | 'join'>('create')
  const [name, setName] = useState('')
  const [isPrivate, setIsPrivate] = useState(false)
  const [invite, setInvite] = useState('')
  const [busy, setBusy] = useState(false)

  async function create() {
    setBusy(true)
    try {
      const space = await client.createSpace({ name: name.trim(), isPrivate })
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      router.replace({ pathname: '/space/[id]', params: { id: space.id } })
    } catch (err: any) {
      Alert.alert('Could not create space', err.message)
    } finally {
      setBusy(false)
    }
  }

  async function join() {
    setBusy(true)
    try {
      const space = await client.joinSpace(invite.trim())
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      router.replace({ pathname: '/space/[id]', params: { id: space.id } })
    } catch (err: any) {
      Alert.alert('Could not join space', err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled">
        <Title>{mode === 'create' ? 'New space' : 'Join a space'}</Title>

        <View style={{ flexDirection: 'row', marginHorizontal: spacing.md, marginBottom: spacing.sm }}>
          {(['create', 'join'] as const).map((m) => (
            <Tappable
              key={m}
              scaleTo={0.98}
              onPress={() => setMode(m)}
              style={{
                borderBottomColor: mode === m ? theme.accent : 'transparent',
                borderBottomWidth: 2,
                marginRight: spacing.md,
                paddingVertical: spacing.xs
              }}
            >
              <Text style={[type.label, { color: mode === m ? theme.accent : theme.muted }]}>
                {m === 'create' ? 'Create' : 'Join with invite'}
              </Text>
            </Tappable>
          ))}
        </View>

        {mode === 'create' ? (
          <Card>
            <TextField
              placeholder="Space name"
              value={name}
              onChangeText={setName}
              maxLength={60}
              style={{ marginHorizontal: 0 }}
            />
            <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginVertical: spacing.sm }}>
              <View style={{ flex: 1, paddingRight: spacing.md }}>
                <Text style={[type.label, { color: theme.text }]}>Private space</Text>
                <Text style={[type.caption, { color: theme.muted }]}>
                  Private spaces are encrypted; only people you invite can read them.
                </Text>
              </View>
              <Switch value={isPrivate} onValueChange={setIsPrivate} trackColor={{ true: theme.accent }} />
            </View>
            <Button label="Create space" onPress={create} loading={busy} disabled={!name.trim()} />
            <Text style={[type.caption, { color: theme.muted, marginTop: spacing.sm }]}>
              You become the space&apos;s owner: your device orders posts and keeps the space
              available to members. As owner you can appoint admins and moderators later.
            </Text>
          </Card>
        ) : (
          <Card>
            <TextField
              placeholder="Paste a space invite (peuple-space:…)"
              value={invite}
              onChangeText={setInvite}
              autoCapitalize="none"
              autoCorrect={false}
              multiline
              style={{ marginHorizontal: 0, minHeight: 80 }}
            />
            <Button label="Join space" onPress={join} loading={busy} disabled={!invite.trim()} />
            <Text style={[type.caption, { color: theme.muted, marginTop: spacing.sm }]}>
              The invite carries everything needed to find and decrypt the space — no server is
              involved.
            </Text>
          </Card>
        )}

        <Button label="Cancel" variant="ghost" onPress={() => router.back()} />
      </ScrollView>
    </Screen>
  )
}
