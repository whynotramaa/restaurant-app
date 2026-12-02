import { useState } from 'react'
import { View, ScrollView } from 'react-native'
import Animated, { Easing, FadeInDown } from 'react-native-reanimated'
import { router } from 'expo-router'
import { CalendarCheck, ChevronRight, Flame, Gift, HandPlatter, Hourglass, Plus, RotateCcw, Tag as TagIcon } from '@/components/icons'
import { activeOrders, challengeProgress, dietOk, fmtDateLong, fmtTime, unseenOffers, userBookings, userWait, waitPosition, type DraftLine, type MenuItem, type User } from '@resto/core'
import { radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Banner, Button, Food, IconDisc, ListCard, Logo, Press, Row, Screen, Section, T } from '@/components'
import { useUser } from '@/lib/session'
import { cart } from '@/lib/cart'
import { useTick } from '@/lib/hooks'
import { useMoney } from '@/lib/money'
import { Carousel } from '@/views/user/kit'
import { PointsCard, WalletButton } from '@/views/user/head'
import { Ticket } from '@/views/user/ticket'

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export default function UserHome() {
  const { s, user } = useUser()
  const { c } = useTheme()
  useTick()
  if (!user) return null
  const first = user.name.split(' ')[0]
  const orders = activeOrders(s, user)
  const wait = userWait(s, user)
  const booking = userBookings(s, user).find((b) => (b.status === 'requested' || b.status === 'confirmed') && b.at > new Date().toISOString())
  const offers = unseenOffers(user)
  const challenges = challengeProgress(s, user)
  const double = s.loyalty.doubleDays.includes(new Date().getDay())
  const birthday = user.birthday && user.birthday.slice(0, 2) === String(new Date().getMonth() + 1).padStart(2, '0')
  const usual = (user.usual ?? []).filter((l) => s.menu.find((m) => m.id === l.itemId)?.available)

  const reorder = () => {
    cart.replace(usual.map<DraftLine>((l) => ({ itemId: l.itemId, qty: l.qty, mods: l.mods, extra: l.extra, course: 1 })))
    router.push('/user/cart')
  }

  const picks = pickFor(s.menu, user)
  const enter = (i: number) => FadeInDown.delay([0, 40, 90][i] ?? 0).duration(280).easing(Easing.bezier(0.23, 1, 0.32, 1))

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Logo size={34} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <T v="label" c="ink-muted">{greeting()}</T>
          <T v="cardTitle">{first}</T>
        </View>
        <WalletButton />
      </View>

      <Animated.View entering={enter(0)}>
        <Month user={user} />
      </Animated.View>

      <Animated.View entering={enter(1)} style={{ gap: 4 }}>
        <Picks items={picks} />
      </Animated.View>

      {double ? <Banner tone="accent" title="Double points today" body="Every bill paid today earns twice the points." /> : null}
      {birthday ? <Banner tone="accent" title="Happy birthday month" body="A juju dhau on us is in your offers. Use it any day this month." /> : null}

      {(orders.length > 0 || wait || booking) && (
        <Section title="Now">
          <ListCard>
            {orders.map((o, i) => {
              const ready = o.lines.filter((l) => l.state === 'ready').length
              const cooking = o.lines.filter((l) => l.state === 'preparing').length
              return (
                <Row key={o.id} left={<IconDisc icon={ready ? HandPlatter : Flame} token={ready ? 'pop-mint' : 'accent'} solid={!!ready} />} last={i === orders.length - 1 && !wait && !booking} onPress={() => router.push('/user/orders')} title={o.pickupAt ? `Pickup order #${o.no}` : `Table ${o.tableLabel}`} sub={ready ? `${ready} ready${o.pickupAt ? ' to collect' : ''}` : cooking ? `${cooking} cooking` : o.pickupAt ? `Pickup at ${fmtTime(o.pickupAt)}` : 'Sent to the kitchen'} />
              )
            })}
            {wait ? <Row last={!booking} left={<IconDisc icon={Hourglass} token={wait.status === 'notified' ? 'pop-mint' : 'pop-butter'} solid={wait.status === 'notified'} />} onPress={() => router.push('/user/visit')} title={wait.status === 'notified' ? 'Your table is ready' : `Number ${waitPosition(s, wait.id)} on the waitlist`} sub={`${wait.party} guests`} /> : null}
            {booking ? <Row last left={<IconDisc icon={CalendarCheck} token="pop-sky" />} onPress={() => router.push('/user/visit')} title={`${fmtDateLong(booking.at)}, ${fmtTime(booking.at)}`} sub={`${booking.party} guests · ${booking.status === 'confirmed' ? 'Confirmed' : 'Waiting for Puzzles to confirm'}`} /> : null}
          </ListCard>
        </Section>
      )}

      <Animated.View entering={enter(2)} style={{ flexDirection: 'row', gap: 12 }}>
        <PointsCard s={s} user={user} onPress={() => router.push('/user/rewards')} />
        <View style={{ flex: 1, gap: 12 }}>
          <QuickTile icon={<IconDisc icon={TagIcon} token="pop-rose" />} label="Offers" sub={offers ? `${offers} new` : `${user.offers.filter((o) => !o.usedAt).length} saved`} onPress={() => router.push('/user/offers')} />
          <QuickTile icon={<IconDisc icon={Gift} token="accent" />} label="Gift" sub="Send points" onPress={() => router.push('/user/gift')} />
        </View>
      </Animated.View>

      {usual.length > 0 && (
        <Ticket tone="pop-sky" stub={<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}><T v="caption" c="ink-muted">Same as last time</T><Button size="sm" variant="primary" label="Order again" icon={(p) => <RotateCcw {...p} />} onPress={reorder} /></View>}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ flexDirection: 'row' }}>
              {usual.slice(0, 3).map((l, i) => <View key={l.itemId} style={{ marginLeft: i ? -18 : 0, borderRadius: 30, borderWidth: 3, borderColor: c.surface, overflow: 'hidden' }}><Food name={s.menu.find((m) => m.id === l.itemId)?.name} size={54} /></View>)}
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="label" c="ink-muted">Your usual</T>
              <T v="bodySM" numberOfLines={2}>{usual.map((l) => `${l.qty} × ${s.menu.find((m) => m.id === l.itemId)?.name}`).join(', ')}</T>
            </View>
          </View>
        </Ticket>
      )}

      <Section title="This month" action={<Button size="sm" variant="ghost" label="All rewards" onPress={() => router.push('/user/rewards')} />}>
        <Ticket tone="pop-butter">
          {challenges.map((ch, i) => (
            <View key={ch.id} style={{ paddingVertical: 10, gap: 8, borderBottomWidth: i === challenges.length - 1 ? 0 : 1, borderBottomColor: c.line }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <T v="bodySM" style={{ flex: 1 }}>{ch.title}</T>
                <T v="caption" c={ch.done ? 'success' : 'ink-muted'}>{ch.done ? `+${ch.bonus} earned` : `+${ch.bonus} points`}</T>
              </View>
              <View style={{ height: 6, borderRadius: radius.pill, backgroundColor: c['surface-3'], overflow: 'hidden' }}>
                <View style={{ width: `${(ch.have / ch.target) * 100}%`, height: '100%', backgroundColor: ch.done ? c.success : c.accent }} />
              </View>
              <T v="caption" c="ink-muted">{ch.have} of {ch.target}</T>
            </View>
          ))}
        </Ticket>
      </Section>

      <Section title="Coming up">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
          {s.specials.map((sp) => (
            <Press key={sp.id} onPress={() => router.push({ pathname: '/user/book', params: { special: sp.id } })} accessibilityLabel={`${sp.title}, ${fmtDateLong(sp.at)}`} style={{ width: 260, borderRadius: radius.lg, backgroundColor: c.surface, padding: 20, paddingTop: 12, gap: 8 }}>
              <Food art={sp.art} size={120} />
              <T v="label" c="ink-muted">{fmtDateLong(sp.at)} · {fmtTime(sp.at)}</T>
              <T v="title">{sp.title}</T>
              <T v="bodyS" c="ink-muted" numberOfLines={3}>{sp.body}</T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <T v="bodySM" c="accent-ink">Book seats</T>
                <ChevronRight size={16} color={c['accent-ink']} />
              </View>
            </Press>
          ))}
        </ScrollView>
      </Section>
    </Screen>
  )
}

function pickFor(menu: MenuItem[], u: User) {
  const score = (m: MenuItem) => (u.favourites.includes(m.id) ? 4 : 0) + ((u.usual ?? []).some((l) => l.itemId === m.id) ? 3 : 0) + (u.likes.includes(m.categoryId) ? 2 : 0) + (m.popular ? 1 : 0)
  return menu.filter((m) => m.available && dietOk(m, u.diet)).sort((a, b) => score(b) - score(a)).slice(0, 8)
}

function Picks({ items }: { items: MenuItem[] }) {
  const { c } = useTheme()
  const { m } = useMoney()
  const [at, setAt] = useState(1)
  const list: (MenuItem | null)[] = [null, ...items]
  return (
    <Carousel
      label="Picked for you"
      items={list}
      index={Math.min(at, list.length - 1)}
      onIndex={setAt}
      card={0.5}
      render={(it, i, on) =>
        it ? (
          <Press onPress={() => (on ? router.push({ pathname: '/user/menu', params: { item: it.id } }) : setAt(i))} scale={0.97} accessibilityLabel={`${it.name}, ${m(it.price)}`} style={{ alignItems: 'center', gap: 10 }}>
            <Food name={it.name} art={it.art} size={176} />
            <T v="cardTitle" align="center" numberOfLines={1}>{it.name}</T>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Chip>{m(it.price)}</Chip>
              <Chip>{`${it.prepMin} min`}</Chip>
            </View>
          </Press>
        ) : (
          <Press onPress={() => router.push('/user/menu')} scale={0.97} accessibilityLabel="Open the menu" style={{ alignItems: 'center', gap: 10 }}>
            <View style={{ width: 176, height: 176, borderRadius: 88, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c['line-strong'], alignItems: 'center', justifyContent: 'center' }}>
              <Plus size={36} color={c['ink-muted']} />
            </View>
            <T v="cardTitle" c="ink-muted">Full menu</T>
          </Press>
        )
      }
    />
  )
}

function Chip({ children }: { children: string }) {
  const { c } = useTheme()
  return (
    <View style={{ height: 26, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: c['surface-2'], justifyContent: 'center' }}>
      <T v="caption" c="ink-muted" tabular>{children}</T>
    </View>
  )
}

function Month({ user }: { user: User }) {
  const { c } = useTheme()
  const now = new Date()
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const spend = Array.from({ length: days }, () => 0)
  for (const b of user.bills) {
    const d = new Date(b.closedAt ?? b.openedAt)
    if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) spend[d.getDate() - 1]! += b.lines.reduce((a, l) => a + l.price * l.qty, 0)
  }
  const top = Math.max(1, ...spend)
  const visits = spend.filter(Boolean).length
  return (
    <View accessible accessibilityLabel={`${visits} ${visits === 1 ? 'visit' : 'visits'} this month`} style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 36 }}>
        {spend.map((v, i) => (
          <View key={i} style={{ width: 4, height: v ? 10 + (v / top) * 26 : 4, borderRadius: 2, backgroundColor: v ? c.accent : i + 1 === now.getDate() ? c.ink : c['line-strong'] }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T v="caption" c="ink-muted">1</T>
        <T v="caption" c="ink-muted">{visits ? `${visits} ${visits === 1 ? 'visit' : 'visits'} this month` : 'No visits yet this month'}</T>
        <T v="caption" c="ink-muted">{days}</T>
      </View>
    </View>
  )
}

function QuickTile({ icon, label, sub, onPress }: { icon: React.ReactNode; label: string; sub: string; onPress: () => void }) {
  const { c } = useTheme()
  return (
    <Press onPress={onPress} accessibilityLabel={`${label}, ${sub}`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, padding: 14, gap: 12 }}>
      {icon}
      <View>
        <T v="bodySM">{label}</T>
        <T v="caption" c="ink-muted">{sub}</T>
      </View>
    </Press>
  )
}
