import { CameraView, useCameraPermissions } from 'expo-camera'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'

import { Button, Card, Screen, Title } from '../components/ui'
import { useCoreClient } from '../core/CoreContext'
import { Events } from '../core/client'
import { radius, spacing, type, useTheme } from '../theme'

type Mode = 'show' | 'scan'

export default function AddContact() {
  const theme = useTheme()
  const client = useCoreClient()
  const [mode, setMode] = useState<Mode>('show')
  const [invite, setInvite] = useState<string | null>(null)
  const [permission, requestPermission] = useCameraPermissions()
  const scanning = useRef(false)

  // Show mode: create an invite and wait for someone to scan it.
  useEffect(() => {
    if (mode !== 'show' || invite) return
    let cancelled = false
    client
      .createInvite()
      .then((res) => {
        if (!cancelled) setInvite(res.invite)
      })
      .catch((err) => Alert.alert('Could not create invite', err.message))
    return () => {
      cancelled = true
    }
  }, [mode, invite, client])

  // Close when the pairing completes.
  useEffect(() => {
    return client.onEvent((event) => {
      if (event.kind === Events.CONTACT_ADDED) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        router.back()
      }
    })
  }, [client])

  async function onScanned(data: string) {
    if (scanning.current) return
    scanning.current = true
    try {
      await client.acceptInvite(data)
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      router.back()
    } catch (err: any) {
      Alert.alert('Pairing failed', err.message, [
        { text: 'OK', onPress: () => (scanning.current = false) }
      ])
    }
  }

  return (
    <Screen>
      <Title>Add contact</Title>
      <Text style={[type.body, { color: theme.muted, marginHorizontal: spacing.md }]}>
        Pairing is mutual: you become each other&apos;s contact. Both phones need to be online.
      </Text>

      <View style={styles.switcher}>
        <Button
          label="My code"
          variant={mode === 'show' ? 'primary' : 'ghost'}
          onPress={() => setMode('show')}
        />
        <Button
          label="Scan"
          variant={mode === 'scan' ? 'primary' : 'ghost'}
          onPress={async () => {
            if (!permission?.granted) {
              const res = await requestPermission()
              if (!res.granted) return
            }
            setMode('scan')
          }}
        />
      </View>

      {mode === 'show' ? (
        <Card style={{ alignItems: 'center', paddingVertical: spacing.xl }}>
          {invite ? (
            <>
              <QRCode value={invite} size={230} backgroundColor="transparent" color={theme.text} />
              <Text style={[type.caption, { color: theme.muted, marginTop: spacing.md, textAlign: 'center' }]}>
                One-time code. Waiting for a scan…
              </Text>
              <ActivityIndicator style={{ marginTop: spacing.sm }} color={theme.accent} />
            </>
          ) : (
            <ActivityIndicator size="large" color={theme.accent} />
          )}
        </Card>
      ) : (
        <View style={[styles.camera, { borderColor: theme.border }]}>
          {permission?.granted ? (
            <CameraView
              style={StyleSheet.absoluteFill}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => onScanned(data)}
            />
          ) : (
            <Text style={[type.body, { color: theme.muted, textAlign: 'center', padding: spacing.lg }]}>
              Camera permission is needed to scan a contact code.
            </Text>
          )}
        </View>
      )}

      <View style={{ marginTop: 'auto', paddingBottom: spacing.lg }}>
        <Button label="Close" variant="ghost" onPress={() => router.back()} />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  camera: {
    alignItems: 'center',
    alignSelf: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
    height: 300,
    justifyContent: 'center',
    marginTop: spacing.md,
    overflow: 'hidden',
    width: 300
  },
  switcher: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginVertical: spacing.md
  }
})
