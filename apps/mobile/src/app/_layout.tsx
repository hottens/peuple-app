import { Stack } from 'expo-router'
import { usePreventScreenCapture } from 'expo-screen-capture'
import { StatusBar } from 'expo-status-bar'
import { ActivityIndicator, Text, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'

import { DmToast } from '../components/DmToast'
import { Button } from '../components/ui'
import { CoreProvider, useCore } from '../core/CoreContext'
import { spacing, ThemeProvider, type, useTheme, useThemeMode } from '../theme'

function Gate() {
  const { status, errorMessage, retryBoot } = useCore()
  const theme = useTheme()
  const { scheme } = useThemeMode()

  const statusBarStyle = scheme === 'dark' ? 'light' : 'dark'

  if (status === 'booting') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.bg }}>
        <StatusBar style={statusBarStyle} />
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    )
  }

  if (status === 'error') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.bg, padding: spacing.xl }}>
        <StatusBar style={statusBarStyle} />
        <Text style={[type.heading, { color: theme.text, textAlign: 'center' }]}>
          The P2P core failed to start
        </Text>
        {errorMessage ? (
          <Text style={[type.caption, { color: theme.muted, textAlign: 'center', marginTop: spacing.sm }]}>
            {errorMessage}
          </Text>
        ) : null}
        <View style={{ marginTop: spacing.lg, width: '100%', maxWidth: 280 }}>
          <Button label="Try again" onPress={retryBoot} />
        </View>
      </View>
    )
  }

  const authenticated = status === 'ready'

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style={statusBarStyle} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }}>
        <Stack.Protected guard={authenticated}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="compose" options={{ presentation: 'modal' }} />
          <Stack.Screen name="add-contact" options={{ presentation: 'modal' }} />
          <Stack.Screen name="space-new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="space-invite" options={{ presentation: 'modal' }} />
          <Stack.Screen name="subscriptions" options={{ presentation: 'modal' }} />
          <Stack.Screen name="devices" options={{ presentation: 'modal' }} />
          <Stack.Screen name="media" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="chat/[id]" />
          <Stack.Screen name="space/[id]" />
          <Stack.Screen name="post/[id]" />
          <Stack.Screen name="person/[id]" />
        </Stack.Protected>
        <Stack.Protected guard={!authenticated}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
      </Stack>
      {authenticated && <DmToast />}
    </View>
  )
}

export default function RootLayout() {
  // Android: blocks OS screenshots and screen recording outright (FLAG_SECURE),
  // and blanks the app in the recent-apps switcher preview. iOS has no API to
  // prevent screenshots — Apple doesn't allow it — this is Android-only in
  // effect; see expo-screen-capture's docs.
  usePreventScreenCapture()

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <CoreProvider>
          <Gate />
        </CoreProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  )
}
