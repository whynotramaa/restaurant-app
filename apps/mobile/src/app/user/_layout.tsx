import { Redirect, Stack } from 'expo-router'
import { useTheme } from '@/theme'
import { useUser } from '@/lib/session'

export default function UserLayout() {
  const { c } = useTheme()
  const { user } = useUser()
  if (!user) return <Redirect href="/sign-in" />
  if (!user.onboarded) return <Redirect href="/onboarding" />
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.canvas }, animation: 'ios_from_right' }}>
      <Stack.Screen name="cart" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="scan" options={{ presentation: 'fullScreenModal', animation: 'fade_from_bottom' }} />
      <Stack.Screen name="card" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
    </Stack>
  )
}
