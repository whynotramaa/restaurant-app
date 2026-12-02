import { View } from 'react-native'
import { Redirect, router } from 'expo-router'
import { ChefHat, HandPlatter, LayoutDashboard } from '@/components/icons'
import { radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Card, Screen, T } from '@/components'
import { AccountButton } from '@/components/account'
import { pathFor, setView, useMe, viewLabel, type View as ViewName } from '@/lib/session'

const info: Record<ViewName, { icon: typeof ChefHat; line: string }> = {
  kitchen: { icon: ChefHat, line: 'Tickets for your station and the day’s totals.' },
  waiter: { icon: HandPlatter, line: 'Deliver ready dishes, answer requests and open tables.' },
  admin: { icon: LayoutDashboard, line: 'Today, floor, orders, bills, money and reports.' },
}

export default function Switch() {
  const { person, views } = useMe()
  const { c } = useTheme()
  if (!person || !views.length) return <Redirect href="/sign-in" />
  const first = person.name.split(' ')[0]
  return (
    <Screen title={`Welcome, ${first}.`} sub="You have more than one job here. Pick the view for this shift. You can switch any time from your account." actions={<AccountButton />}>
      <View style={{ gap: 12 }}>
        {views.map((v) => {
          const Icon = info[v].icon
          return (
            <Card
              key={v}
              onPress={() => {
                setView(v)
                router.replace(pathFor(v))
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 72 }}>
                <View style={{ width: 56, height: 56, borderRadius: radius.sm, backgroundColor: c['surface-2'], alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={28} color={c.ink} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="title">{viewLabel[v]}</T>
                  <T v="bodyS" c="ink-muted">{info[v].line}</T>
                </View>
              </View>
            </Card>
          )
        })}
      </View>
    </Screen>
  )
}
