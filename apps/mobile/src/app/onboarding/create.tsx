import { router } from 'expo-router'
import { useState } from 'react'
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native'

import { Button, Card, Screen, TextField, Title } from '../../components/ui'
import { useCore } from '../../core/CoreContext'
import { spacing, type, useTheme } from '../../theme'

export default function CreateIdentity() {
  const theme = useTheme()
  const { createIdentity } = useCore()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [mnemonic, setMnemonic] = useState<string | null>(null)

  async function onCreate() {
    if (!name.trim()) return
    setBusy(true)
    try {
      setMnemonic(await createIdentity(name.trim()))
    } catch (err: any) {
      Alert.alert('Could not create identity', err.message)
    } finally {
      setBusy(false)
    }
  }

  if (mnemonic) {
    const words = mnemonic.split(' ')
    return (
      <Screen>
        <ScrollView>
          <Title>Your recovery phrase</Title>
          <Text style={[type.body, { color: theme.muted, marginHorizontal: spacing.md }]}>
            These 12 words are the only way to recover your identity. Write them down and keep
            them offline. Peuple has no servers — nobody can reset this for you.
          </Text>
          <Card style={{ marginTop: spacing.md }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {words.map((word, i) => (
                <View
                  key={i}
                  style={{
                    backgroundColor: theme.bg,
                    borderRadius: 8,
                    paddingHorizontal: spacing.sm + 2,
                    paddingVertical: spacing.xs + 2
                  }}
                >
                  <Text style={[type.label, { color: theme.text }]}>
                    <Text style={{ color: theme.muted }}>{i + 1}. </Text>
                    {word}
                  </Text>
                </View>
              ))}
            </View>
          </Card>
          <Button label="I wrote them down" onPress={() => router.replace('/')} />
        </ScrollView>
      </Screen>
    )
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <Title>What should people call you?</Title>
        <Text style={[type.body, { color: theme.muted, marginHorizontal: spacing.md, marginBottom: spacing.md }]}>
          Your name stays on your device and is only shared with contacts you add yourself.
        </Text>
        <TextField
          placeholder="Display name"
          value={name}
          onChangeText={setName}
          autoFocus
          maxLength={40}
          returnKeyType="done"
          onSubmitEditing={onCreate}
        />
        <Button label="Generate my keys" onPress={onCreate} disabled={!name.trim()} loading={busy} />
      </KeyboardAvoidingView>
    </Screen>
  )
}
