import { router } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'

import { Button, Screen } from '../../components/ui'
import { radius, spacing, type, useTheme } from '../../theme'

export default function Welcome() {
  const theme = useTheme()
  return (
    <Screen>
      <Animated.View entering={FadeIn.duration(500)} style={styles.hero}>
        <Animated.View
          entering={FadeInDown.delay(80).springify().damping(16)}
          style={[styles.mark, { backgroundColor: theme.accent }]}
        >
          <Text style={{ color: theme.accentText, fontSize: 34, fontWeight: '800' }}>P</Text>
        </Animated.View>
        <Animated.Text
          entering={FadeInDown.delay(160).springify().damping(16)}
          style={[type.title, { color: theme.text, marginTop: spacing.md }]}
        >
          Peuple
        </Animated.Text>
        <Animated.Text
          entering={FadeInDown.delay(240).springify().damping(16)}
          style={[type.body, { color: theme.muted, textAlign: 'center', marginTop: spacing.sm }]}
        >
          A social space that lives on your phone.{'\n'}
          No accounts. No servers reading your life.{'\n'}
          Your people, your keys, your content.
        </Animated.Text>
      </Animated.View>
      <View style={{ paddingBottom: spacing.xl }}>
        <Button label="Create my identity" onPress={() => router.push('/onboarding/create')} />
        <Button
          label="Recover with my phrase"
          variant="ghost"
          onPress={() => router.push('/onboarding/recover')}
        />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', flex: 1, justifyContent: 'center', padding: spacing.xl },
  mark: {
    alignItems: 'center',
    borderRadius: radius.lg,
    height: 72,
    justifyContent: 'center',
    width: 72
  }
})
