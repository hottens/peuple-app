import { router } from 'expo-router'
import { useState } from 'react'
import { Alert, KeyboardAvoidingView, Platform, Text } from 'react-native'

import { Button, Screen, TextField, Title } from '../../components/ui'
import { useCore } from '../../core/CoreContext'
import { spacing, type, useTheme } from '../../theme'

export default function Recover() {
  const theme = useTheme()
  const { recoverIdentity } = useCore()
  const [phrase, setPhrase] = useState('')
  const [busy, setBusy] = useState(false)

  const wordCount = phrase.trim().split(/\s+/).filter(Boolean).length

  async function onRecover() {
    setBusy(true)
    try {
      await recoverIdentity(phrase)
      router.replace('/')
    } catch (err: any) {
      Alert.alert('Recovery failed', err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <Title>Recover your identity</Title>
        <Text style={[type.body, { color: theme.muted, marginHorizontal: spacing.md, marginBottom: spacing.md }]}>
          Enter your 12-word recovery phrase. Your keys and content cores are rebuilt from it;
          contacts stored on encrypted mirrors are restored when they come back online.
        </Text>
        <TextField
          placeholder="apple banana cherry …"
          value={phrase}
          onChangeText={setPhrase}
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          multiline
          style={{ minHeight: 100, textAlignVertical: 'top', paddingTop: spacing.sm + 4 }}
        />
        <Button
          label={wordCount === 12 ? 'Recover' : `Recover (${wordCount}/12 words)`}
          onPress={onRecover}
          disabled={wordCount !== 12}
          loading={busy}
        />
      </KeyboardAvoidingView>
    </Screen>
  )
}
