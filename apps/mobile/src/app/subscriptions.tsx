import { router, useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Alert, ScrollView, Share, Text, View } from 'react-native'

import type { Subscription } from '@peuple/rpc'

import { Avatar, Button, Card, Screen, TextField, Title } from '../components/ui'
import { Tappable } from '../components/Tappable'
import { useCore, useCoreClient } from '../core/CoreContext'
import { spacing, type, useTheme } from '../theme'

export default function SubscriptionsScreen() {
  const theme = useTheme()
  const { version } = useCore()
  const client = useCoreClient()
  const [subs, setSubs] = useState<Subscription[]>([])
  const [card, setCard] = useState('')
  const [busy, setBusy] = useState(false)
  const [publicShare, setPublicShare] = useState<{ enabled: boolean; shareCard: string | null }>({
    enabled: false,
    shareCard: null
  })

  useFocusEffect(
    useCallback(() => {
      void version
      client.listSubscriptions().then(setSubs).catch(() => {})
      client.getPublicShare().then(setPublicShare).catch(() => {})
    }, [client, version])
  )

  async function subscribe() {
    setBusy(true)
    try {
      const sub = await client.subscribe(card.trim())
      setCard('')
      setSubs((s) => (s.some((x) => x.publicKey === sub.publicKey) ? s : [...s, sub]))
    } catch (err: any) {
      Alert.alert('Could not subscribe', err.message)
    } finally {
      setBusy(false)
    }
  }

  function unsubscribe(sub: Subscription) {
    Alert.alert(`Unsubscribe from ${sub.name}?`, 'Their posts disappear from your feed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Unsubscribe',
        style: 'destructive',
        onPress: async () => {
          await client.unsubscribe(sub.publicKey).catch(() => {})
          setSubs((s) => s.filter((x) => x.publicKey !== sub.publicKey))
        }
      }
    ])
  }

  async function enableCompanyMode() {
    setBusy(true)
    try {
    const { shareCard } = await client.enablePublicFeed()
      setPublicShare({ enabled: true, shareCard })
    } catch (err: any) {
      Alert.alert('Could not enable', err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: spacing.xl }}>
        <Title>Subscriptions</Title>

        <Card>
          <Text style={[type.heading, { color: theme.text }]}>Follow a company</Text>
          <Text style={[type.caption, { color: theme.muted, marginTop: spacing.xs }]}>
            Subscribing is the only way sponsored content reaches your feed — and it&apos;s entirely
            your call. Companies never learn who follows them.
          </Text>
          <TextField
            placeholder="Paste a share card (peuple-co:…)"
            value={card}
            onChangeText={setCard}
            autoCapitalize="none"
            autoCorrect={false}
            style={{ marginHorizontal: 0, marginTop: spacing.sm }}
          />
          <Button label="Subscribe" onPress={subscribe} loading={busy} disabled={!card.trim()} />
        </Card>

        {subs.map((sub) => (
          <Card key={sub.publicKey}>
            <View style={{ alignItems: 'center', flexDirection: 'row' }}>
              <Avatar name={sub.name} size={40} />
              <View style={{ flex: 1, marginLeft: spacing.sm + 4 }}>
                <Text style={[type.label, { color: theme.text }]}>{sub.name}</Text>
                <Text style={[type.caption, { color: theme.muted }]} numberOfLines={1}>
                  {sub.publicKey}
                </Text>
              </View>
              <Tappable onPress={() => unsubscribe(sub)} hitSlop={8}>
                <Text style={{ color: theme.danger, fontSize: 15 }}>Remove</Text>
              </Tappable>
            </View>
          </Card>
        ))}

        <Card>
          <Text style={[type.heading, { color: theme.text }]}>Publish a public feed</Text>
          <Text style={[type.caption, { color: theme.muted, marginTop: spacing.xs }]}>
            For companies and creators: a public, unencrypted feed anyone can subscribe to with
            your share card.
          </Text>
          {publicShare.enabled && publicShare.shareCard ? (
            <>
              <Text style={[type.caption, { color: theme.muted, marginTop: spacing.sm }]} selectable numberOfLines={3}>
                {publicShare.shareCard}
              </Text>
              <Button
                label="Share card"
                variant="ghost"
                onPress={() => Share.share({ message: publicShare.shareCard! })}
              />
              <Button label="New public post" onPress={() => router.push({ pathname: '/compose', params: { publicFeed: '1' } })} />
            </>
          ) : (
            <Button label="Enable public feed" variant="ghost" onPress={enableCompanyMode} loading={busy} />
          )}
        </Card>

        <Button label="Done" variant="ghost" onPress={() => router.back()} />
      </ScrollView>
    </Screen>
  )
}
