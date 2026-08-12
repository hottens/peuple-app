import { Ionicons } from '@expo/vector-icons'
import { File } from 'expo-file-system'
import * as Haptics from 'expo-haptics'
import * as ImagePicker from 'expo-image-picker'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native'

import { Button, Screen, TextField, Title } from '../components/ui'
import { GifPickerSheet } from '../components/GifPickerSheet'
import { Tappable } from '../components/Tappable'
import { useCoreClient } from '../core/CoreContext'
import { radius, spacing, type, useTheme } from '../theme'

interface Draft {
  mime: string
  data: string
  previewUri: string
}

const MAX_MEDIA_BYTES = 25 * 1024 * 1024

export default function Compose() {
  const theme = useTheme()
  const client = useCoreClient()
  const { publicFeed } = useLocalSearchParams<{ publicFeed?: string }>()
  const isPublic = publicFeed === '1'
  const [text, setText] = useState('')
  const [media, setMedia] = useState<Draft[]>([])
  const [busy, setBusy] = useState(false)
  const [gifPickerOpen, setGifPickerOpen] = useState(false)

  async function pick() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      quality: 0.7,
      base64: true
    })
    const asset = res.assets?.[0]
    if (!asset) return
    try {
      let data = asset.base64 ?? null
      if (!data) {
        // Videos aren't base64-encoded by the picker; read from disk.
        data = new File(asset.uri).base64Sync()
      }
      const bytes = Math.ceil((data.length * 3) / 4)
      if (bytes > MAX_MEDIA_BYTES) {
        Alert.alert('Too large', 'Media is capped at 25MB in this version.')
        return
      }
      setMedia((m) => [
        ...m,
        { mime: asset.mimeType ?? 'application/octet-stream', data, previewUri: asset.uri }
      ])
    } catch (err: any) {
      Alert.alert('Could not attach media', err.message)
    }
  }

  function addGif(gif: { mime: string; data: string }) {
    setMedia((m) => [...m, { mime: gif.mime, data: gif.data, previewUri: `data:${gif.mime};base64,${gif.data}` }])
  }

  async function post() {
    setBusy(true)
    try {
      const payload = {
        text: text.trim(),
        media: media.map(({ mime, data }) => ({ mime, data }))
      }
      if (isPublic) await client.createPublicPost(payload)
      else await client.createPost(payload)
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      router.back()
    } catch (err: any) {
      Alert.alert('Could not post', err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <Title>{isPublic ? 'Post to your public feed' : 'Share with your people'}</Title>
      <Text style={[type.caption, { color: theme.muted, marginHorizontal: spacing.md }]}>
        {isPublic
          ? 'Public posts are unencrypted and visible to every subscriber.'
          : 'Posts are encrypted on this phone. Only your contacts hold the key.'}
      </Text>
      <TextField
        placeholder="What's happening?"
        value={text}
        onChangeText={setText}
        multiline
        autoFocus
        style={{ minHeight: 120, textAlignVertical: 'top', paddingTop: spacing.sm + 4, marginTop: spacing.md }}
      />
      {media.length > 0 && (
        <ScrollView horizontal contentContainerStyle={{ paddingHorizontal: spacing.md, gap: spacing.sm }}>
          {media.map((m, i) => (
            <Tappable
              key={i}
              growOnHold
              onLongPress={() => setMedia(media.filter((_, j) => j !== i))}
            >
              {m.mime.startsWith('image/') ? (
                <Image source={{ uri: m.previewUri }} style={styles.preview} />
              ) : (
                <View style={[styles.preview, { backgroundColor: theme.border, alignItems: 'center', justifyContent: 'center' }]}>
                  <Ionicons name="videocam-outline" size={30} color={theme.muted} />
                </View>
              )}
            </Tappable>
          ))}
        </ScrollView>
      )}
      <View style={{ marginTop: 'auto', paddingBottom: spacing.lg }}>
        <Button label="Add photo or video" variant="ghost" onPress={pick} />
        <Button label="Add GIF" variant="ghost" onPress={() => setGifPickerOpen(true)} />
        <Button
          label="Post"
          onPress={post}
          disabled={!text.trim() && media.length === 0}
          loading={busy}
        />
        <Button label="Cancel" variant="ghost" onPress={() => router.back()} />
      </View>

      <GifPickerSheet visible={gifPickerOpen} onClose={() => setGifPickerOpen(false)} onSelect={addGif} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  preview: { borderRadius: radius.sm, height: 90, width: 90 }
})
