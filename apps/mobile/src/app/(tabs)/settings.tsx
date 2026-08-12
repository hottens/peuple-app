import { Ionicons } from '@expo/vector-icons'
import * as ImagePicker from 'expo-image-picker'
import { router } from 'expo-router'
import { useState } from 'react'
import { Alert, ScrollView, Text, View } from 'react-native'

import { Avatar, Button, Card, Divider, Screen, SegmentedToggle, TextField, Title } from '../../components/ui'
import { Tappable } from '../../components/Tappable'
import { useCore, useCoreClient } from '../../core/CoreContext'
import { loadMnemonic } from '../../core/secure'
import { accentPalettes, spacing, type, useTheme, useThemeMode, type AccentId } from '../../theme'

function AccentSwatch({
  id,
  selected,
  onPress
}: {
  id: AccentId
  selected: boolean
  onPress: () => void
}) {
  const theme = useTheme()
  const { scheme } = useThemeMode()
  const hex = accentPalettes[id][scheme]
  return (
    <Tappable
      haptic
      scaleTo={0.92}
      onPress={onPress}
      style={{ alignItems: 'center', gap: spacing.xs }}
    >
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 2,
          borderColor: selected ? theme.text : 'transparent'
        }}
      >
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: hex,
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          {selected && <Ionicons name="checkmark" size={18} color="#fff" />}
        </View>
      </View>
      <Text style={[type.caption, { color: theme.muted }]}>{accentPalettes[id].label}</Text>
    </Tappable>
  )
}

export default function SettingsScreen() {
  const theme = useTheme()
  const { mode, setMode, accentId, setAccentId } = useThemeMode()
  const { profile, refreshProfile } = useCore()
  const client = useCoreClient()
  const [name, setName] = useState(profile?.name ?? '')
  const [about, setAbout] = useState(profile?.about ?? '')
  const [avatar, setAvatar] = useState<string | null>(profile?.avatar ?? null)
  const [mnemonic, setMnemonic] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function pickAvatar() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.4,
      base64: true
    })
    const asset = res.assets?.[0]
    if (asset?.base64) setAvatar(`data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`)
  }

  async function save() {
    setSaving(true)
    try {
      await client.setProfile({ name: name.trim(), about: about.trim(), avatar })
      await refreshProfile()
      Alert.alert('Saved', 'Contacts see your updated profile the next time you sync.')
    } catch (err: any) {
      Alert.alert('Could not save', err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
        <Title>You</Title>

        <Card>
          <Tappable onPress={pickAvatar} style={{ alignItems: 'center', marginBottom: spacing.md }}>
            <Avatar name={name || '?'} uri={avatar} size={84} />
            <Text style={[type.caption, { color: theme.accent, marginTop: spacing.sm }]}>
              Change photo
            </Text>
          </Tappable>
          <TextField placeholder="Display name" value={name} onChangeText={setName} maxLength={40} style={{ marginHorizontal: 0 }} />
          <TextField placeholder="About (optional)" value={about} onChangeText={setAbout} maxLength={140} style={{ marginHorizontal: 0 }} />
          <Button label="Save profile" onPress={save} loading={saving} disabled={!name.trim()} />
        </Card>

        <Card>
          <Text style={[type.heading, { color: theme.text }]}>Your address</Text>
          <Text style={[type.caption, { color: theme.muted, marginTop: spacing.xs }]} selectable>
            {profile?.publicKey}
          </Text>
          <Text style={[type.caption, { color: theme.muted, marginTop: spacing.sm }]}>
            This key is your identity. Sharing it is safe — content stays encrypted for contacts
            only.
          </Text>
        </Card>

        <Card>
          <Text style={[type.heading, { color: theme.text }]}>Appearance</Text>
          <View style={{ marginTop: spacing.sm }}>
            <SegmentedToggle
              value={mode}
              onChange={setMode}
              options={[
                { value: 'system', label: 'System' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' }
              ]}
            />
          </View>
        </Card>

        <Card>
          <Text style={[type.heading, { color: theme.text }]}>Accent color</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.md }}>
            {(Object.keys(accentPalettes) as AccentId[]).map((id) => (
              <AccentSwatch key={id} id={id} selected={accentId === id} onPress={() => setAccentId(id)} />
            ))}
          </View>
        </Card>

        <Card>
          <Tappable scaleTo={0.98} onPress={() => router.push('/subscriptions')} style={{ paddingVertical: spacing.xs }}>
            <Text style={[type.label, { color: theme.text }]}>Subscriptions</Text>
            <Text style={[type.caption, { color: theme.muted, marginTop: 2 }]}>
              Companies you follow, and your own public feed.
            </Text>
          </Tappable>
          <View style={{ marginVertical: spacing.sm }}>
            <Divider />
          </View>
          <Tappable scaleTo={0.98} onPress={() => router.push('/devices')} style={{ paddingVertical: spacing.xs }}>
            <Text style={[type.label, { color: theme.text }]}>Linked devices</Text>
            <Text style={[type.caption, { color: theme.muted, marginTop: 2 }]}>
              Authorize browsers with signed, revocable delegations.
            </Text>
          </Tappable>
        </Card>

        <Card>
          <Text style={[type.heading, { color: theme.text }]}>Recovery phrase</Text>
          {mnemonic ? (
            <Text style={[type.body, { color: theme.text, marginTop: spacing.sm }]} selectable>
              {mnemonic}
            </Text>
          ) : (
            <Button
              label="Reveal recovery phrase"
              variant="ghost"
              onPress={async () => setMnemonic(await loadMnemonic())}
            />
          )}
          <Text style={[type.caption, { color: theme.muted, marginTop: spacing.sm }]}>
            Anyone with these words becomes you. Never enter them anywhere except a fresh Peuple
            install.
          </Text>
        </Card>

        <View style={{ marginTop: spacing.md }}>
          <Text style={[type.caption, { color: theme.muted, textAlign: 'center' }]}>
            Peuple 0.2 — peer-to-peer, end-to-end encrypted.{'\n'}No servers hold your data.
          </Text>
        </View>
      </ScrollView>
    </Screen>
  )
}
