import { Ionicons } from '@expo/vector-icons'
import { Tabs } from 'expo-router'

import { useCore } from '../../core/CoreContext'
import { useTheme } from '../../theme'

export default function TabsLayout() {
  const theme = useTheme()
  const { unreadTotal, spaceInvites } = useCore()
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.muted,
        tabBarStyle: { backgroundColor: theme.card, borderTopColor: theme.border }
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Feed',
          tabBarIcon: ({ color }) => <Ionicons name="home-outline" size={22} color={color} />
        }}
      />
      <Tabs.Screen
        name="spaces"
        options={{
          title: 'Spaces',
          tabBarIcon: ({ color }) => <Ionicons name="business-outline" size={22} color={color} />,
          tabBarBadge: spaceInvites.length > 0 ? spaceInvites.length : undefined,
          tabBarBadgeStyle: { backgroundColor: theme.accent2, color: theme.accent2Text }
        }}
      />
      <Tabs.Screen
        name="chats"
        options={{
          title: 'Chats',
          tabBarIcon: ({ color }) => <Ionicons name="chatbubble-outline" size={22} color={color} />,
          tabBarBadge: unreadTotal > 0 ? unreadTotal : undefined,
          tabBarBadgeStyle: { backgroundColor: theme.accent2, color: theme.accent2Text }
        }}
      />
      <Tabs.Screen
        name="contacts"
        options={{
          title: 'Peuple',
          tabBarIcon: ({ color }) => <Ionicons name="people-outline" size={22} color={color} />
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'You',
          tabBarIcon: ({ color }) => <Ionicons name="settings-outline" size={22} color={color} />
        }}
      />
    </Tabs>
  )
}
