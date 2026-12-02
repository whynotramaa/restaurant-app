import { useEffect } from 'react'
import { View } from 'react-native'
import { fmtDate, markOffersSeen, money, type Offer } from '@resto/core'
import { Empty, Section, Status, T } from '@/components'
import { useUser } from '@/lib/session'
import { UserScreen } from '@/views/user/head'
import { Ticket } from '@/views/user/ticket'

const SOURCE: Record<Offer['source'], string> = { reward: 'Reward', campaign: 'Offer', gift: 'Gift', birthday: 'Birthday', welcome: 'Welcome' }

export default function Offers() {
  const { s, user } = useUser()
  useEffect(() => {
    markOffersSeen()
  }, [])
  if (!user) return null
  const now = new Date().toISOString()
  const live = user.offers.filter((o) => !o.usedAt && o.expiresAt > now)
  const old = user.offers.filter((o) => o.usedAt || o.expiresAt <= now)
  const value = (o: Offer) => (o.kind === 'percent' ? `${o.value / 100}% off` : o.kind === 'flat' ? `${money(s, o.value)} off` : s.menu.find((m) => m.id === o.itemId)?.name ?? 'Free item')
  return (
    <UserScreen back title="Offers" sub="Show the code when you pay, at the table or the counter.">
      {live.length ? live.map((o) => <OfferCard key={o.id} offer={o} tag={SOURCE[o.source]} value={value(o)} />) : <Empty art="ticket" title="No offers right now" body="Rewards you redeem, gifts and offers from Puzzles show up here." />}
      {old.length > 0 && (
        <Section title="Used or expired">
          {old.map((o) => <OfferCard key={o.id} offer={o} tag={SOURCE[o.source]} value={value(o)} dim />)}
        </Section>
      )}
    </UserScreen>
  )
}

const TONE: Record<Offer['source'], string> = { reward: 'pop-butter', campaign: 'pop-sky', gift: 'accent', birthday: 'pop-rose', welcome: 'pop-mint' }

function OfferCard({ offer, tag, value, dim }: { offer: Offer; tag: string; value: string; dim?: boolean }) {
  return (
    <Ticket tone={TONE[offer.source]} dim={dim} stub={
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ gap: 2 }}>
          <T v="label" c="ink-muted">Code</T>
          <T v="numeric" style={{ letterSpacing: 3, fontSize: 20, lineHeight: 26 }} selectable>{offer.code}</T>
        </View>
        <T v="caption" c="ink-muted" align="right">{offer.usedAt ? `Used ${fmtDate(offer.usedAt)}` : `Until ${fmtDate(offer.expiresAt)}`}</T>
      </View>
    }>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Status token={TONE[offer.source]} icon={null}>{tag}</Status>
      </View>
      <T v="displayM" numberOfLines={2} style={{ marginTop: 6 }}>{value}</T>
      <T v="title">{offer.title}</T>
      <T v="bodyS" c="ink-muted">{offer.body}</T>
    </Ticket>
  )
}
