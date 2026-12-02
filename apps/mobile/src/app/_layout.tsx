import { themes } from '@resto/tokens'
import '@/lib/storage'
import { useCallback, useEffect, useState } from 'react'
import { Platform, Pressable, Text, View } from 'react-native'
import { Stack, type ErrorBoundaryProps } from 'expo-router'
import { resetDemo } from '@resto/core'
import { StatusBar } from 'expo-status-bar'
import * as SystemUI from 'expo-system-ui'
import { useFonts } from 'expo-font'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { ThemeProvider, useTheme } from '@/theme'
import { Grain, Splash, ToastHost } from '@/components'
import { useNotifications } from '@/lib/notify'

function Notifier() {
  useNotifications()
  return null
}

const ink = themes.evening
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, backgroundColor: ink.canvas, justifyContent: 'center', padding: 24, gap: 12 }}>
      <Text style={{ color: ink.ink, fontSize: 22, fontWeight: '600' }}>Something went wrong</Text>
      <Text style={{ color: ink['ink-muted'], fontSize: 15 }}>{error.message}</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={{ backgroundColor: ink.accent, borderRadius: 12, padding: 14, alignItems: 'center' }}>
        <Text style={{ color: ink['on-accent'], fontSize: 16, fontWeight: '600' }}>Try again</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          resetDemo()
          retry()
        }}
        style={{ padding: 14, alignItems: 'center' }}
      >
        <Text style={{ color: ink['ink-muted'], fontSize: 15 }}>Reset demo data</Text>
      </Pressable>
    </View>
  )
}

function Shell() {
  const { c } = useTheme()
  const [splash, setSplash] = useState(true)
  const hide = useCallback(() => setSplash(false), [])
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.canvas).catch(() => {})
  }, [c.canvas])
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <StatusBar style={c['status-bar']} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.canvas }, animation: Platform.OS === 'android' ? 'fade_from_bottom' : 'default', animationDuration: 200, gestureEnabled: true }}>
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        <Stack.Screen name="sign-in" options={{ animation: 'fade' }} />
        <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="user" options={{ animation: 'fade' }} />
      </Stack>
      <Notifier />
      <Grain />
      <ToastHost />
      {splash ? <Splash onDone={hide} /> : null}
    </View>
  )
}

export default function RootLayout() {
  const [loaded] = useFonts({
    'HafferXH-Regular': require('../../assets/fonts/HafferXH-Regular.ttf'),
    'HafferXH-Medium': require('../../assets/fonts/HafferXH-Medium.ttf'),
    SeasonMix: require('../../assets/fonts/SeasonMix.ttf'),
  })
  if (!loaded) return <View style={{ flex: 1, backgroundColor: themes.evening.canvas }} />
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <Shell />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
