import { CameraView, useCameraPermissions } from 'expo-camera'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useRef, useState } from 'react'
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native'

import type { DeviceDelegation } from '@peuple/rpc'

import { Button, Card, Screen, TextField, Title } from '../components/ui'
import { Tappable } from '../components/Tappable'
import { useCore, useCoreClient } from '../core/CoreContext'
import { radius, spacing, type, useTheme } from '../theme'

function deviceStatus(device: DeviceDelegation): { label: string; danger: boolean } {
  if (device.revokedAt) return { label: 'Revoked', danger: true }
  if (Date.now() >= device.expiresAt) return { label: 'Expired', danger: true }
  const days = Math.ceil((device.expiresAt - Date.now()) / (24 * 3600 * 1000))
  return { label: `Valid ${days}d`, danger: false }
}

export default function DevicesScreen() {
  const theme = useTheme()
  const { version } = useCore()
  const client = useCoreClient()
  const [devices, setDevices] = useState<DeviceDelegation[]>([])
  const [deviceKey, setDeviceKey] = useState('')
  const [deviceName, setDeviceName] = useState('')
  const [busy, setBusy] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [permission, requestPermission] = useCameraPermissions()
  const scanLock = useRef(false)

  useFocusEffect(
    useCallback(() => {
      void version
      client.listDevices().then(setDevices).catch(() => {})
    }, [client, version])
  )

  async function linkWithCode(code: string) {
    setBusy(true)
    try {
      const delegation = await client.acceptDevicePairing({
        invite: code.trim(),
        name: deviceName.trim() || 'Laptop',
        scopes: ['read', 'dm']
      })
      setDeviceKey('')
      setDeviceName('')
      setScanning(false)
      setDevices((d) => [...d.filter((x) => x.device !== delegation.device), delegation])
      Alert.alert('Device linked', `${delegation.name || 'The device'} can now read and send DMs.`)
      return true
    } catch (err: any) {
      Alert.alert('Could not link device', err.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  async function authorize() {
    await linkWithCode(deviceKey)
  }

  async function onScanned(data: string) {
    if (scanLock.current) return
    scanLock.current = true
    const ok = await linkWithCode(data)
    if (!ok) scanLock.current = false
  }

  function revoke(device: DeviceDelegation) {
    Alert.alert(`Revoke ${device.name || 'device'}?`, 'The browser session stops being accepted immediately.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Revoke',
        style: 'destructive',
        onPress: async () => {
          await client.revokeDevice(device.device).catch(() => {})
          setDevices((d) =>
            d.map((x) => (x.device === device.device ? { ...x, revokedAt: Date.now() } : x))
          )
        }
      }
    ])
  }

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: spacing.xl }}>
        <Title>Linked devices</Title>

        <Card>
          <Text style={[type.heading, { color: theme.text }]}>Link a laptop</Text>
          <Text style={[type.caption, { color: theme.muted, marginTop: spacing.xs }]}>
            Your phone stays the root of trust: it signs a scoped, expiring delegation for the
            laptop and delivers it directly, peer-to-peer. No raw keys ever leave this device.
            Both devices need to be online.
          </Text>
          <TextField
            placeholder="Device name (e.g. Work laptop)"
            value={deviceName}
            onChangeText={setDeviceName}
            maxLength={40}
            style={{ marginHorizontal: 0, marginTop: spacing.sm }}
          />

          {scanning ? (
            <>
              <View style={[styles.camera, { borderColor: theme.border }]}>
                {permission?.granted ? (
                  <CameraView
                    style={StyleSheet.absoluteFill}
                    barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                    onBarcodeScanned={({ data }) => onScanned(data)}
                  />
                ) : (
                  <Text style={[type.body, { color: theme.muted, textAlign: 'center', padding: spacing.lg }]}>
                    Camera permission is needed to scan.
                  </Text>
                )}
              </View>
              <Button
                label="Cancel"
                variant="ghost"
                onPress={() => {
                  scanLock.current = false
                  setScanning(false)
                }}
              />
            </>
          ) : (
            <>
              <Button
                label="Scan the laptop's QR code"
                onPress={async () => {
                  if (!permission?.granted) {
                    const res = await requestPermission()
                    if (!res.granted) return
                  }
                  setScanning(true)
                }}
                loading={busy}
              />
              <TextField
                placeholder="Or paste the pairing code"
                value={deviceKey}
                onChangeText={setDeviceKey}
                autoCapitalize="none"
                autoCorrect={false}
                style={{ marginHorizontal: 0 }}
              />
              <Button
                label="Link device"
                variant="ghost"
                onPress={authorize}
                loading={busy}
                disabled={!deviceKey.trim()}
              />
            </>
          )}
        </Card>

        {devices.map((device) => {
          const status = deviceStatus(device)
          return (
            <Card key={device.device}>
              <View style={{ alignItems: 'center', flexDirection: 'row' }}>
                <View style={{ flex: 1 }}>
                  <Text style={[type.label, { color: theme.text }]}>{device.name || 'Device'}</Text>
                  <Text style={[type.caption, { color: theme.muted }]} numberOfLines={1}>
                    {device.device}
                  </Text>
                  <Text style={[type.caption, { color: status.danger ? theme.danger : theme.muted }]}>
                    {status.label} · scopes: {device.scopes.join(', ')}
                  </Text>
                </View>
                {!device.revokedAt && (
                  <Tappable onPress={() => revoke(device)} hitSlop={8}>
                    <Text style={{ color: theme.danger, fontSize: 15 }}>Revoke</Text>
                  </Tappable>
                )}
              </View>
            </Card>
          )
        })}

        <Button label="Done" variant="ghost" onPress={() => router.back()} />
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  camera: {
    alignItems: 'center',
    alignSelf: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
    height: 280,
    justifyContent: 'center',
    marginTop: spacing.sm,
    overflow: 'hidden',
    width: 280
  }
})
