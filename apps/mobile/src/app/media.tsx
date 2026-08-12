import { Ionicons } from '@expo/vector-icons'
import { File, Paths } from 'expo-file-system'
import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { useVideoPlayer, VideoView } from 'expo-video'
import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'

import { useCoreClient } from '../core/CoreContext'
import { Tappable } from '../components/Tappable'
import { spacing, type } from '../theme'

// Full-screen media viewer. Media is fetched block-by-block from the swarm
// (or the blind mirror), decrypted locally, and never touches a server.
export default function MediaViewer() {
  const params = useLocalSearchParams<{ author: string; feedId: string; blob: string; mime: string }>()
  const client = useCoreClient()
  const [uri, setUri] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const isVideo = params.mime?.startsWith('video/')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
      const { data } = await client.getMedia({
          author: params.author,
          feedId: Number(params.feedId),
          blob: JSON.parse(params.blob)
        })
        if (cancelled) return
        if (isVideo) {
          // Videos play from a decrypted temp file in the app sandbox.
          const ext = params.mime.split('/')[1] ?? 'mp4'
          const file = new File(Paths.cache, `peuple-media-${Date.now()}.${ext}`)
          file.write(data, { encoding: 'base64' })
          setUri(file.uri)
        } else {
          setUri(`data:${params.mime};base64,${data}`)
        }
      } catch (err: any) {
        if (!cancelled) setError(err.message)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [client, params.author, params.feedId, params.blob, params.mime, isVideo])

  return (
    <View style={styles.container}>
      {error ? (
        <Text style={[type.body, { color: '#fff', textAlign: 'center', padding: spacing.xl }]}>
          Could not load media: {error}
        </Text>
      ) : !uri ? (
        <ActivityIndicator size="large" color="#fff" />
      ) : isVideo ? (
        <Player uri={uri} />
      ) : (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="contain" />
      )}
      <Tappable scaleTo={0.85} onPress={() => router.back()} style={styles.close} hitSlop={12}>
        <Ionicons name="close-outline" size={28} color="#fff" />
      </Tappable>
    </View>
  )
}

function Player({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true
    p.play()
  })
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" />
}

const styles = StyleSheet.create({
  close: { position: 'absolute', right: spacing.lg, top: spacing.xl + spacing.md },
  container: {
    alignItems: 'center',
    backgroundColor: '#000',
    flex: 1,
    justifyContent: 'center'
  }
})
