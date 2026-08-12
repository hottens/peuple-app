import { Ionicons } from '@expo/vector-icons'
import b4a from 'b4a'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native'

import { GIPHY_API_KEY } from '../core/config'
import { radius, spacing, type, useTheme } from '../theme'
import { Tappable } from './Tappable'

interface GifResult {
  id: string
  preview: string
  full: string
}

const GIPHY_BASE = 'https://api.giphy.com/v1/gifs'
const RESULT_LIMIT = 24
// Preference order for the downloaded-and-sent copy — good quality without
// grabbing whatever the largest available rendition happens to be.
const FULL_FORMAT_PREFERENCE = ['downsized', 'fixed_height', 'original']

async function fetchGiphy(endpoint: 'search' | 'trending', query?: string): Promise<GifResult[]> {
  const params = new URLSearchParams({
    api_key: GIPHY_API_KEY,
    limit: String(RESULT_LIMIT),
    rating: 'pg-13'
  })
  if (query) params.set('q', query)
  const res = await fetch(`${GIPHY_BASE}/${endpoint}?${params.toString()}`)
  if (!res.ok) throw new Error(`GIF search failed (${res.status})`)
  const json = await res.json()
  const results: GifResult[] = []
  for (const item of json.data ?? []) {
    const formats = item.images || {}
    const preview = formats.fixed_width_small?.url || formats.fixed_width_downsampled?.url
    const full = FULL_FORMAT_PREFERENCE.map((f) => formats[f]?.url).find(Boolean)
    if (preview && full) results.push({ id: item.id, preview, full })
  }
  return results
}

export function GifPickerSheet({
  visible,
  onClose,
  onSelect
}: {
  visible: boolean
  onClose: () => void
  onSelect: (media: { mime: string; data: string }) => void
}) {
  const theme = useTheme()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GifResult[]>([])
  const [loading, setLoading] = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const search = useCallback(async (q: string) => {
    if (!GIPHY_API_KEY) return
    setLoading(true)
    setError(null)
    try {
      setResults(await fetchGiphy(q ? 'search' : 'trending', q || undefined))
    } catch (err: any) {
      setError(err.message || 'Could not load GIFs')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!visible) return
    const handle = setTimeout(() => search(query), query ? 350 : 0)
    return () => clearTimeout(handle)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, query])

  async function select(item: GifResult) {
    setDownloadingId(item.id)
    setError(null)
    try {
      const res = await fetch(item.full)
      if (!res.ok) throw new Error()
      const bytes = new Uint8Array(await res.arrayBuffer())
      const data = b4a.toString(bytes, 'base64')
      onSelect({ mime: 'image/gif', data })
      setQuery('')
      onClose()
    } catch {
      setError('Could not download that GIF — try another one.')
    } finally {
      setDownloadingId(null)
    }
  }

  if (!visible) return null

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: theme.card }]} onPress={() => {}}>
          <View style={styles.header}>
            <Text style={[type.label, { color: theme.text }]}>GIF</Text>
            <Tappable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={theme.muted} />
            </Tappable>
          </View>

          {!GIPHY_API_KEY ? (
            <View style={styles.empty}>
              <Ionicons name="key-outline" size={32} color={theme.muted} />
              <Text style={[type.body, { color: theme.muted, textAlign: 'center', marginTop: spacing.sm }]}>
                GIF search isn&apos;t configured. Set EXPO_PUBLIC_GIPHY_API_KEY (see .env.example) to enable it.
              </Text>
            </View>
          ) : (
            <>
              <View style={[styles.searchBar, { backgroundColor: theme.bg }]}>
                <Ionicons name="search-outline" size={16} color={theme.muted} />
                <TextInput
                  placeholder="Search GIFs"
                  placeholderTextColor={theme.muted}
                  value={query}
                  onChangeText={setQuery}
                  style={[type.body, { flex: 1, color: theme.text, marginLeft: spacing.sm }]}
                  autoFocus
                />
              </View>

              {error ? (
                <Text style={[type.caption, { color: theme.danger, textAlign: 'center', marginTop: spacing.sm }]}>
                  {error}
                </Text>
              ) : null}

              {loading ? (
                <ActivityIndicator style={{ marginTop: spacing.xl }} color={theme.accent} />
              ) : (
                <FlatList
                  data={results}
                  keyExtractor={(item) => item.id}
                  numColumns={3}
                  style={{ flex: 1 }}
                  contentContainerStyle={{ padding: spacing.xs }}
                  renderItem={({ item }) => (
                    <Tappable
                      scaleTo={0.95}
                      disabled={downloadingId !== null}
                      onPress={() => select(item)}
                      style={[styles.tile, { backgroundColor: theme.border }]}
                    >
                      <Image source={{ uri: item.preview }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                      {downloadingId === item.id && (
                        <View style={[StyleSheet.absoluteFill, styles.tileOverlay]}>
                          <ActivityIndicator color="#fff" />
                        </View>
                      )}
                    </Tappable>
                  )}
                  ListEmptyComponent={
                    <Text style={[type.caption, { color: theme.muted, textAlign: 'center', marginTop: spacing.xl }]}>
                      No results.
                    </Text>
                  }
                />
              )}
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: 'rgba(0,0,0,0.4)',
    flex: 1,
    justifyContent: 'flex-end'
  },
  empty: {
    alignItems: 'center',
    padding: spacing.xl
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md
  },
  searchBar: {
    alignItems: 'center',
    borderRadius: radius.md,
    flexDirection: 'row',
    margin: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  sheet: {
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    height: '75%'
  },
  tile: {
    aspectRatio: 1,
    borderRadius: radius.sm,
    flex: 1,
    margin: 2,
    overflow: 'hidden'
  },
  tileOverlay: {
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center'
  }
})
