import { View } from 'react-native'
import Animated, { Easing, FadeInDown } from 'react-native-reanimated'
import { router, type Href } from 'expo-router'
import { Armchair, AtSign, Ban, Cake, CalendarHeart, CupSoda, Flame, Gift, Heart, Salad, TriangleAlert, User as UserIcon, Users } from '@/components/icons'
import { ALLERGENS, DIETS, SEATING } from '@resto/core'
import { radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Food, Press, T } from '@/components'
import { useUser } from '@/lib/session'
import { UserScreen } from '@/views/user/head'
import { monthDayLabel } from '@/views/user/kit'

const HEAT = ['No heat', 'Mild', 'Medium', 'Hot']
const list = (xs: string[], none: string) => (xs.length ? xs.join(', ') : none)

export default function Preferences() {
  const { s, user } = useUser()
  if (!user) return null
  const name = (id: string) => s.menu.find((m) => m.id === id)?.name ?? s.categories.find((c) => c.id === id)?.name ?? id
  const year = new Date().getFullYear()
  const groups: { title: string; tiles: [string, typeof Heart, string, string][] }[] = [
    {
      title: 'You',
      tiles: [
        ['name', UserIcon, 'Name', user.name || 'Not set'],
        ['user', AtSign, 'Username', `@${user.username}`],
        ['age', Cake, 'Age', user.birthYear ? `${year - user.birthYear} years` : 'Not set'],
        ['birthday', Gift, 'Birthday', monthDayLabel(user.birthday) || 'Not set'],
      ],
    },
    {
      title: 'How you eat',
      tiles: [
        ['diet', Salad, 'Diet', DIETS[user.diet]],
        ['allergy', TriangleAlert, 'Allergies', list(user.allergies.map((a) => ALLERGENS[a]), 'None')],
        ['likes', Heart, 'Loves', list(user.likes.map(name), 'Nothing yet')],
        ['spice', Flame, 'Heat', HEAT[user.spice] ?? 'Mild'],
        ['drinks', CupSoda, 'Drinks', list(user.drinks.map(name), 'None picked')],
        ['avoid', Ban, 'Skips', list(user.avoid.map((a) => a[0]!.toUpperCase() + a.slice(1)), 'Eats everything')],
      ],
    },
    {
      title: 'How you dine',
      tiles: [
        ['party', Users, 'Party', user.party === 1 ? 'Just me' : `${user.party} guests`],
        ['seat', Armchair, 'Seat', SEATING[user.seating]],
        ['occasion', CalendarHeart, 'Dates', list(user.occasions.map((o) => o.label), 'None saved')],
      ],
    },
  ]
  return (
    <UserScreen back title="Taste and profile">
      <View style={{ alignItems: 'center', gap: 12, paddingVertical: 8 }}>
        <Food name={s.menu.find((m) => m.id === user.favourites[0])?.name ?? 'Masala chiya'} size={112} />
        <T v="headline" align="center">{user.name || 'You'}</T>
        <T v="bodyS" c="ink-muted" align="center">Tap anything to change it. The menu, bookings and the kitchen use these.</T>
      </View>
      {groups.map((g, gi) => (
        <Animated.View key={g.title} entering={FadeInDown.delay([0, 50, 90][gi]).duration(260).easing(Easing.bezier(0.23, 1, 0.32, 1))} style={{ gap: 12 }}>
          <T v="label" c="ink-muted">{g.title}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {g.tiles.map(([key, I, label, value]) => (
              <Tile key={key} href={{ pathname: '/onboarding', params: { edit: key } }} label={label} value={value} Icon={I} />
            ))}
          </View>
        </Animated.View>
      ))}
    </UserScreen>
  )
}

function Tile({ href, label, value, Icon }: { href: Href; label: string; value: string; Icon: typeof Heart }) {
  const { c } = useTheme()
  return (
    <Press onPress={() => router.push(href)} scale={0.97} accessibilityLabel={`${label}, ${value}. Change`} style={{ width: '48%', flexGrow: 1, minHeight: 128, borderRadius: radius.lg, backgroundColor: c.surface, padding: 16, gap: 12, justifyContent: 'space-between' }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c['accent-soft'], alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={20} color={c['accent-ink']} />
      </View>
      <View style={{ gap: 2 }}>
        <T v="caption" c="ink-muted">{label}</T>
        <T v="cardTitle" numberOfLines={2}>{value}</T>
      </View>
    </Press>
  )
}
