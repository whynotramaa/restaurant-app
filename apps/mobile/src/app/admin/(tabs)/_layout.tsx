import { Tabs } from 'expo-router'
import { Armchair, ClipboardList, Grid2x2, Home, ReceiptText } from '@/components/icons'
import { readyToDeliver, useStore } from '@resto/core'
import { useTheme } from '@/theme'
import { BottomBar, tabIcon } from '@/components/tabbar'

const some = (n: number) => (n > 0 ? n : undefined)

export default function AdminTabs() {
  const { c } = useTheme()
  const s = useStore()
  const requests = s.tables.filter((t) => t.request && !t.request.acked).length
  const ready = readyToDeliver(s).length
  const bills = s.tables.filter((t) => t.state === 'bill_requested').length
  const approvals = s.approvals.filter((a) => a.status === 'pending').length
  return (
    <Tabs tabBar={(p) => <BottomBar {...p} urgent={['floor']} />} screenOptions={{ headerShown: false, animation: 'fade', sceneStyle: { backgroundColor: c.canvas } }}>
      <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: tabIcon(Home) }} />
      <Tabs.Screen name="floor" options={{ title: 'Floor', tabBarBadge: some(requests), tabBarAccessibilityLabel: requests ? `Floor, ${requests} guest ${requests === 1 ? 'request' : 'requests'}` : 'Floor', tabBarIcon: tabIcon(Armchair) }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders', tabBarBadge: some(ready), tabBarAccessibilityLabel: ready ? `Orders, ${ready} ready to serve` : 'Orders', tabBarIcon: tabIcon(ClipboardList) }} />
      <Tabs.Screen name="bills" options={{ title: 'Bills', tabBarBadge: some(bills), tabBarAccessibilityLabel: bills ? `Bills, ${bills} ${bills === 1 ? 'table wants' : 'tables want'} the bill` : 'Bills', tabBarIcon: tabIcon(ReceiptText) }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarBadge: some(approvals), tabBarAccessibilityLabel: approvals ? `More, ${approvals} ${approvals === 1 ? 'approval' : 'approvals'} waiting` : 'More', tabBarIcon: tabIcon(Grid2x2) }} />
    </Tabs>
  )
}
