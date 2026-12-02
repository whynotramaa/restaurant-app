import { useState } from 'react'
import { Linking, View } from 'react-native'
import { router } from 'expo-router'
import { ArrowUpRight, UtensilsCrossed } from '@/components/icons'
import { cancelBooking, dietOk, fmtDateLong, fmtTime, joinWait, leaveWait, setPreorder, userBookings, userWait, waitPosition, type Booking } from '@resto/core'
import { radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Button, ConfirmSheet, SlideAction, Field, Food, Press, Row, SearchInput, Section, Sheet, Status, Stepper, T, toast } from '@/components'
import { useUser } from '@/lib/session'
import { useTick } from '@/lib/hooks'
import { UserScreen } from '@/views/user/head'
import { Carousel, Ring, Wheel } from '@/views/user/kit'
import { BookForm } from '@/views/user/book-form'

const STATUS: Record<Booking['status'], [string, string]> = { requested: ['Waiting to confirm', 'status-reserved'], confirmed: ['Confirmed', 'success'], arrived: ['Arrived', 'status-seated'], seated: ['Seated', 'status-seated'], cancelled: ['Cancelled', 'danger'], no_show: ['Missed', 'danger'] }

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function Visit() {
  const { s, user } = useUser()
  const { c } = useTheme()
  const [party, setParty] = useState(user?.party ?? 2)
  const [cancel, setCancel] = useState<Booking>()
  const [pre, setPre] = useState<Booking>()
  const [event, setEvent] = useState(0)
  const [booked, setBooked] = useState(0)
  useTick(15_000)
  if (!user) return null
  const now = new Date().toISOString()
  const upcoming = userBookings(s, user).filter((b) => b.at > now && b.status !== 'cancelled')
  const wait = userWait(s, user)
  const pos = wait ? waitPosition(s, wait.id) : 0
  const waiting = s.waitlist.filter((w) => w.status === 'waiting').length
  const directions = () => Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(`${s.settings.restaurant}, ${s.settings.address}`)}`).catch(() => toast('No maps app could open the address.', { tone: 'danger' }))
  const hm = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  const mins = new Date().getHours() * 60 + new Date().getMinutes()
  const open = mins >= hm(s.settings.opensAt) && mins < hm(s.settings.closesAt)
  const call = () => Linking.openURL(`tel:${s.settings.phone.replace(/[^\d+]/g, '')}`).catch(() => toast(`This device cannot call. The number is ${s.settings.phone}.`, { tone: 'danger' }))
  return (
    <UserScreen title="Visit">
      <Section title="Book a table">
        <BookForm key={booked} onBooked={() => setBooked((n) => n + 1)} />
      </Section>

      {upcoming.length ? (
        <Section title="Your bookings">
          <View style={{ gap: 12 }}>
            {upcoming.map((b) => {
              const sp = s.specials.find((x) => x.id === b.specialId)
              const items = (b.preorder ?? []).reduce((a, l) => a + l.qty, 0)
              const d = new Date(b.at)
              return (
                <View key={b.id} style={{ borderRadius: radius.lg, backgroundColor: c.surface, overflow: 'hidden' }}>
                  <View style={{ flexDirection: 'row', gap: 16, padding: 16, alignItems: 'center' }}>
                    <View style={{ width: 64, height: 72, borderRadius: radius.md, backgroundColor: c['accent-soft'], alignItems: 'center', justifyContent: 'center' }}>
                      <T v="caption" c="accent-ink">{WD[d.getDay()]}</T>
                      <T v="headline" c="accent-ink" tabular>{d.getDate()}</T>
                    </View>
                    <View style={{ flex: 1, gap: 4 }}>
                      <T v="title">{fmtTime(b.at)}</T>
                      <T v="bodyS" c="ink-muted" numberOfLines={1}>{[sp?.title, `${b.party} guests`, b.occasion].filter(Boolean).join(' · ')}</T>
                      <Status size="sm" token={STATUS[b.status][1]}>{STATUS[b.status][0]}</Status>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: c.line, borderStyle: 'dashed' }}>
                    <Button size="sm" variant="secondary" label={items ? `Pre-order, ${items} items` : 'Pre-order food'} icon={(p) => <UtensilsCrossed {...p} />} onPress={() => setPre(b)} style={{ borderRadius: radius.pill }} />
                    <Button size="sm" variant="ghost" label="Cancel" onPress={() => setCancel(b)} style={{ borderRadius: radius.pill }} />
                  </View>
                </View>
              )
            })}
          </View>
        </Section>
      ) : null}

      <Section title="Walking in?">
        {wait ? (
          <View style={{ alignItems: 'center', gap: 12, padding: 20, borderRadius: radius.lg, backgroundColor: c.surface }}>
            <Ring value={wait.status === 'notified' ? 1 : 1 / Math.max(pos, 1)} size={150} stroke={12}>
              {wait.status === 'notified' ? <T v="title" c="accent-ink">Ready</T> : (
                <>
                  <T v="displayM" tabular>{pos}</T>
                  <T v="caption" c="ink-muted">in line</T>
                </>
              )}
            </Ring>
            <T v="body" align="center">{wait.status === 'notified' ? 'Your table is ready. Come to the host stand now.' : `About ${wait.quoted} minutes for ${wait.party}. We send a notification when it is ready.`}</T>
            <Button size="md" variant="ghost" label="Leave the waitlist" onPress={() => { leaveWait(wait.id); toast('You left the waitlist.') }} />
          </View>
        ) : (
          <View style={{ gap: 20, paddingVertical: 24, paddingHorizontal: 8, borderRadius: radius.lg, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line }}>
            <T v="bodyS" c="ink-muted" align="center">{waiting ? `${waiting} ${waiting === 1 ? 'party is' : 'parties are'} waiting now. How many of you?` : 'No queue right now. How many of you?'}</T>
            <Wheel horizontal size={64} label="Party size" values={Array.from({ length: 20 }, (_, i) => i + 1)} value={party} onChange={setParty} render={(p, on) => <T v={on ? 'displayM' : 'title'} c={on ? 'ink' : 'ink-muted'} tabular style={{ height: 72, lineHeight: 72 }}>{p}</T>} />
            <View style={{ paddingHorizontal: 12, paddingBottom: 4 }}>
              <SlideAction key={party} height={64} label={`Slide to join the waitlist · ${party}`} doneLabel="You’re on the waitlist" onCommit={() => { const r = joinWait(party); toast(r.msg, { tone: r.ok ? 'success' : 'danger' }) }} />
            </View>
          </View>
        )}
      </Section>

      {s.specials.length > 0 && (
        <Section title="Coming up">
          <Carousel
            label="Events"
            items={s.specials}
            index={Math.min(event, s.specials.length - 1)}
            onIndex={setEvent}
            card={0.66}
            render={(sp, i, on) => (
              <Press onPress={() => (on ? router.push({ pathname: '/user/book', params: { special: sp.id } }) : setEvent(i))} scale={0.97} accessibilityLabel={`${sp.title}, ${fmtDateLong(sp.at)}. Book seats`} style={{ width: '100%', alignItems: 'center', gap: 10, padding: 20, borderRadius: radius.lg, backgroundColor: on ? c['surface-2'] : c.surface }}>
                <Food art={sp.art} size={140} />
                <T v="label" c="accent-ink">{fmtDateLong(sp.at)} · {fmtTime(sp.at)}</T>
                <T v="title" align="center">{sp.title}</T>
                <T v="bodyS" c="ink-muted" align="center" numberOfLines={3}>{sp.body}</T>
              </Press>
            )}
          />
        </Section>
      )}

      <Section title="Find us">
        <View style={{ gap: 14, padding: 20, borderRadius: radius.lg, backgroundColor: c.surface }}>
          <View style={{ gap: 4 }}>
            <T v="headlineS">{s.settings.restaurant}</T>
            <T v="body" c="ink-muted">{s.settings.address}</T>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: open ? c.success : c['ink-faint'] }} />
            <T v="bodySM">{open ? 'Open now' : 'Closed now'}</T>
            <T v="bodyS" c="ink-muted" tabular>· {s.settings.opensAt} to {s.settings.closesAt} every day</T>
          </View>
          <View style={{ flexDirection: 'row', gap: 20, paddingTop: 4 }}>
            <Press onPress={directions} accessibilityLabel={`Directions to ${s.settings.restaurant}`} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 32 }}>
              <T v="bodySM" style={{ textDecorationLine: 'underline' }}>Get directions</T>
              <ArrowUpRight size={16} color={c.ink} />
            </Press>
            <Press onPress={call} accessibilityLabel={`Call ${s.settings.phone}`} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 32 }}>
              <T v="bodySM" tabular style={{ textDecorationLine: 'underline' }}>{s.settings.phone}</T>
            </Press>
          </View>
        </View>
      </Section>

      <ConfirmSheet open={!!cancel} onClose={() => setCancel(undefined)} title="Cancel this booking?" body={cancel ? `${fmtDateLong(cancel.at)} at ${fmtTime(cancel.at)} for ${cancel.party}.` : ''} confirm="Cancel booking" keepLabel="Keep it" danger note="Puzzles gets an email so the table goes to someone else." onConfirm={() => { cancelBooking(cancel!.id); setCancel(undefined); toast('Booking cancelled.') }} />
      <PreorderSheet booking={pre} onClose={() => setPre(undefined)} />
    </UserScreen>
  )
}

function PreorderSheet({ booking, onClose }: { booking?: Booking; onClose: () => void }) {
  const { s, user } = useUser()
  const [q, setQ] = useState('')
  const [qty, setQty] = useState<Record<string, number>>({})
  const [last, setLast] = useState<string>()
  if (booking && booking.id !== last) {
    setLast(booking.id)
    setQty(Object.fromEntries((booking.preorder ?? []).map((l) => [l.itemId, l.qty])))
  }
  const items = s.menu.filter((m) => m.available && (!user || dietOk(m, user.diet)) && (!q || m.name.toLowerCase().includes(q.toLowerCase())))
  return (
    <Sheet
      open={!!booking}
      onClose={onClose}
      title="Pre-order food"
      sub="The kitchen starts it shortly before you arrive. Pay at the table as usual."
      footer={
        <SlideAction
          key={booking?.id}
          height={64}
          label="Slide to save the pre-order"
          doneLabel="Pre-order saved"
          onCommit={() => {
            setPreorder(booking!.id, Object.entries(qty).filter(([, n]) => n > 0).map(([itemId, n]) => ({ itemId, qty: n })))
            toast('Pre-order saved.')
            setTimeout(onClose, 600)
          }}
        />
      }
    >
      <SearchInput value={q} onChange={setQ} placeholder="Search dishes" />
      <View>
        {items.map((m) => (
          <Row key={m.id} title={m.name} right={<Stepper label={m.name} value={qty[m.id] ?? 0} min={0} max={20} onChange={(n) => setQty((x) => ({ ...x, [m.id]: n }))} />} />
        ))}
      </View>
      {!items.length ? <Field label="No dishes match"><T v="bodyS" c="ink-muted">Clear the search to see more.</T></Field> : null}
    </Sheet>
  )
}
