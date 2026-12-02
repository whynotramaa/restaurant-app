import { Redirect, Tabs } from 'expo-router'
import { ConciergeBell, HandPlatter, LayoutGrid } from '@/components/icons'
import { readyToDeliver } from '@resto/core'
import { useTheme } from '@/theme'
import { useMe } from '@/lib/session'
import { BottomBar, tabIcon } from '@/components/tabbar'

export default function WaiterLayout() {
  const { c } = useTheme()
  const { s, person, views } = useMe()
  if (!person || !views.includes('waiter')) return <Redirect href="/" />
  const ready = readyToDeliver(s).length
  const asks = s.tables.filter((t) => t.request && !t.request.acked).length
  return (
    <Tabs tabBar={(p) => <BottomBar {...p} urgent={['requests']} />} screenOptions={{ headerShown: false, animation: 'fade', sceneStyle: { backgroundColor: c.canvas } }}>
      <Tabs.Screen name="index" options={{ title: 'Deliver', tabBarBadge: ready || undefined, tabBarAccessibilityLabel: ready ? `Deliver, ${ready} ready` : 'Deliver', tabBarIcon: tabIcon(HandPlatter) }} />
      <Tabs.Screen name="requests" options={{ title: 'Requests', tabBarBadge: asks || undefined, tabBarAccessibilityLabel: asks ? `Requests, ${asks} waiting` : 'Requests', tabBarIcon: tabIcon(ConciergeBell) }} />
      <Tabs.Screen name="tables" options={{ title: 'Tables', tabBarIcon: tabIcon(LayoutGrid) }} />
    </Tabs>
  )
}
