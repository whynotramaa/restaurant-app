import { Tabs } from 'expo-router'
import { CalendarDays, Home, Receipt, UserRound, UtensilsCrossed } from '@/components/icons'
import { activeOrders, unseenOffers } from '@resto/core'
import { useTheme } from '@/theme'
import { BottomBar, tabIcon } from '@/components/tabbar'
import { useUser } from '@/lib/session'
import { useCart } from '@/lib/cart'

const some = (n: number) => (n > 0 ? n : undefined)

export default function UserTabs() {
  const { c } = useTheme()
  const { s, user } = useUser()
  const cart = useCart().reduce((a, l) => a + l.qty, 0)
  const live = user ? activeOrders(s, user).length : 0
  const offers = user ? unseenOffers(user) : 0
  return (
    <Tabs tabBar={(p) => <BottomBar {...p} />} screenOptions={{ headerShown: false, animation: 'fade', sceneStyle: { backgroundColor: c.canvas } }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarBadge: some(offers), tabBarAccessibilityLabel: offers ? `Home, ${offers} new offers` : 'Home', tabBarIcon: tabIcon(Home) }} />
      <Tabs.Screen name="menu" options={{ title: 'Menu', tabBarBadge: some(cart), tabBarAccessibilityLabel: cart ? `Menu, ${cart} in your order` : 'Menu', tabBarIcon: tabIcon(UtensilsCrossed) }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders', tabBarBadge: some(live), tabBarAccessibilityLabel: live ? `Orders, ${live} live` : 'Orders', tabBarIcon: tabIcon(Receipt) }} />
      <Tabs.Screen name="visit" options={{ title: 'Visit', tabBarIcon: tabIcon(CalendarDays) }} />
      <Tabs.Screen name="me" options={{ title: 'Me', tabBarIcon: tabIcon(UserRound) }} />
    </Tabs>
  )
}
