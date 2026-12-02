import { useState } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { Download, Gift, LogOut, QrCode, SlidersHorizontal, Crown, Tag, Trash2 } from '@/components/icons'
import { ALLERGENS, deleteUser, DIETS, exportUser, tierOf, updateUser, userSignOut } from '@resto/core'
import { radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Avatar, Button, ConfirmSheet, Field, Food, ListCard, Press, Row, Section, Segmented, Switch, T, toast } from '@/components'
import { useUser } from '@/lib/session'
import { cart } from '@/lib/cart'
import { UserScreen } from '@/views/user/head'
import { pushAllowed } from '@/lib/notify'

export default function Me() {
  const { s, user } = useUser()
  const { c, name, setName } = useTheme()
  const [del, setDel] = useState(false)
  if (!user) return null
  const live = user.offers.filter((o) => !o.usedAt && o.expiresAt > new Date().toISOString()).length
  const icon = (I: typeof Tag) => <I size={20} color={c['ink-muted']} />
  const push = (k: keyof typeof user.push) => async (v: boolean) => {
    if (v && !(await pushAllowed())) return
    updateUser({ push: { ...user.push, [k]: v } })
  }

  const exportData = async () => {
    try {
      const f = new File(Paths.cache, 'puzzles-my-data.json')
      f.create({ overwrite: true })
      f.write(exportUser(s))
      if (!(await Sharing.isAvailableAsync())) return toast('Sharing is not available on this device.', { tone: 'danger' })
      await Sharing.shareAsync(f.uri, { mimeType: 'application/json', dialogTitle: 'Your Puzzles data', UTI: 'public.json' })
    } catch {
      toast('The file could not be written. Free some space and try again.', { tone: 'danger' })
    }
  }

  const leave = () => {
    cart.clear()
    router.replace('/sign-in')
  }

  return (
    <UserScreen title="Me">
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Avatar name={user.name} size={96} />
        <T v="headline" align="center">{user.name}</T>
        <T v="bodyS" c="ink-muted" align="center">@{user.username} · {user.email}</T>
        <View style={{ height: 32, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: c['accent-soft'], justifyContent: 'center' }}>
          <T v="bodySM" c="accent-ink">{tierOf(s, user).tier.name} member · {user.points} points</T>
        </View>
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Round icon={QrCode} label="My QR" onPress={() => router.push('/user/card')} />
        <Round icon={Crown} label="Rewards" onPress={() => router.push('/user/rewards')} />
        <Round icon={Tag} label="Offers" badge={live} onPress={() => router.push('/user/offers')} />
        <Round icon={Gift} label="Gifts" onPress={() => router.push('/user/gift')} />
      </View>

      <Press onPress={() => router.push('/user/preferences')} scale={0.98} accessibilityLabel={`Taste and profile. ${DIETS[user.diet]}. Change`} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, borderRadius: radius.lg, backgroundColor: c.surface }}>
        <Food name={s.menu.find((m) => user.likes.includes(m.categoryId))?.name ?? 'Thakali khana set, veg'} size={72} />
        <View style={{ flex: 1, gap: 4 }}>
          <T v="cardTitle">Taste and profile</T>
          <T v="bodyS" c="ink-muted" numberOfLines={2}>{[DIETS[user.diet], user.allergies.length ? `allergic to ${user.allergies.map((a) => ALLERGENS[a].toLowerCase()).join(', ')}` : 'no allergies', `${user.party} usually`].join(' · ')}</T>
        </View>
        <SlidersHorizontal size={20} color={c['ink-muted']} />
      </Press>

      <Section title="Notifications">
        <ListCard>
          <Row title="Orders" sub="Ready to collect, ready at the table" right={<Switch label="Order notifications" value={user.push.orders} onChange={push('orders')} />} />
          <Row title="Bookings and waitlist" sub="Confirmations, reminders, your table is ready" right={<Switch label="Booking notifications" value={user.push.bookings} onChange={push('bookings')} />} />
          <Row title="Offers" sub="New offers and points earned" right={<Switch label="Offer notifications" value={user.push.offers} onChange={push('offers')} />} />
          <Row last title="Offers by email" sub="Unsubscribe from any email too" right={<Switch label="Offers by email" value={user.emailOffers} onChange={(v) => updateUser({ emailOffers: v })} />} />
        </ListCard>
      </Section>

      <Field label="Theme">
        <Segmented block label="Theme" value={name} onChange={setName} items={[{ value: 'evening', label: 'Evening' }, { value: 'daylight', label: 'Daylight' }]} />
      </Field>

      <Section title="Your data">
        <ListCard>
          <Row left={icon(Download)} title="Export my data" sub="Profile, points, bills and bookings as a file" onPress={exportData} />
          <Row last left={<Trash2 size={20} color={c.danger} />} title="Delete my account" sub="Your name comes off every bill. The bills stay." onPress={() => setDel(true)} />
        </ListCard>
      </Section>

      <Button block variant="danger" label="Sign out" icon={(p) => <LogOut {...p} />} onPress={() => { userSignOut(); leave() }} />

      <ConfirmSheet open={del} onClose={() => setDel(false)} title="Delete your account?" body={`You lose ${user.points} points and every saved offer. Bills keep their numbers but lose your name. This cannot be undone.`} confirm="Delete account" danger note="Puzzles keeps paid bills because the law requires it." onConfirm={() => { setDel(false); deleteUser(); toast('Your account is deleted.'); leave() }} />
    </UserScreen>
  )
}

function Round({ icon: I, label, badge, onPress }: { icon: typeof Tag; label: string; badge?: number; onPress: () => void }) {
  const { c } = useTheme()
  return (
    <Press onPress={onPress} scale={0.95} accessibilityLabel={badge ? `${label}, ${badge}` : label} style={{ alignItems: 'center', gap: 8, width: 76 }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
        <I size={24} color={c.ink} />
        {badge ? <View style={{ position: 'absolute', top: 2, right: 2, minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}><T v="caption" color={c['on-accent']} tabular>{badge}</T></View> : null}
      </View>
      <T v="caption" c="ink-muted">{label}</T>
    </Press>
  )
}
