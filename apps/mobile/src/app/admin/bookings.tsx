import { useState } from 'react'
import { View } from 'react-native'
import { Bell, Check, Plus, Users } from '@/components/icons'
import { daysFrom, fmtDateLong, fmtTime, mins, openTable, setBookingStatus, setWaitStatus, useStore, type Booking } from '@resto/core'
import { space } from '@resto/tokens'
import { Button, Card, Empty, Screen, Segmented, Status, T, toast } from '@/components'
import { useTick } from '@/lib/hooks'
import { Actions, Item, Split } from '@/views/admin/money/common'
import { NewBooking, NewWait } from '@/views/admin/money/booking-sheets'

const ST: Record<Booking['status'], [string, string]> = {
  requested: ['Requested', 'pop-butter'],
  confirmed: ['Confirmed', 'pop-sky'],
  arrived: ['Arrived', 'accent'],
  seated: ['Seated', 'success'],
  cancelled: ['Cancelled', 'ink-faint'],
  no_show: ['No-show', 'danger'],
}

export default function Bookings() {
  useTick()
  const s = useStore()
  const [view, setView] = useState<'today' | 'upcoming' | 'waitlist'>('today')
  const [add, setAdd] = useState(false)
  const [wait, setWait] = useState(false)
  const today = s.bookings.filter((b) => daysFrom(b.at) === 0).sort((a, b) => a.at.localeCompare(b.at))
  const upcoming = s.bookings.filter((b) => daysFrom(b.at) > 0).sort((a, b) => a.at.localeCompare(b.at))
  const waiting = s.waitlist.filter((w) => w.status === 'waiting' || w.status === 'notified')
  const list = view === 'today' ? today : upcoming
  const covers = today.filter((b) => !['cancelled', 'no_show'].includes(b.status)).reduce((a, b) => a + b.party, 0)
  const tableLabel = (id?: string) => s.tables.find((t) => t.id === id)?.label

  const seat = (b: Booking) => {
    if (b.tableId) {
      const t = s.tables.find((x) => x.id === b.tableId)
      if (t && (t.state === 'reserved' || t.state === 'free')) openTable(t.id, b.party)
    }
    setBookingStatus(b.id, 'seated')
    toast(`${b.name} seated${b.tableId ? ` at Table ${tableLabel(b.tableId)}` : ''}.`)
  }

  return (
    <Screen back="More" title="Bookings" sub={`${today.length} today · ${covers} ${covers === 1 ? 'guest' : 'guests'} · ${waiting.length} waiting`}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
        <Button variant="primary" icon={(p) => <Plus {...p} />} label="New booking" onPress={() => setAdd(true)} />
        <Button icon={(p) => <Users {...p} />} label="Add to waitlist" onPress={() => setWait(true)} />
      </View>
      <Segmented label="Bookings" value={view} onChange={setView} block items={[{ value: 'today', label: 'Today', count: today.length }, { value: 'upcoming', label: 'Upcoming', count: upcoming.length }, { value: 'waitlist', label: 'Waitlist', count: waiting.length }]} />

      {view !== 'waitlist' ? (
        <Card>
          {list.length === 0 ? (
            <Empty art="bell" title={view === 'today' ? 'No bookings today.' : 'Nothing booked ahead.'} body="Guests book from Puzzles' page. You can also add phone bookings here." />
          ) : (
            list.map((b, i) => (
              <Item key={b.id} last={i === list.length - 1} dim={['cancelled', 'no_show'].includes(b.status)}>
                <Split
                  left={
                    <>
                      <T v="bodySM">{b.name}</T>
                      <T v="caption" c="ink-muted">{b.note ?? b.email}</T>
                    </>
                  }
                  right={<Status token={ST[b.status][1]}>{ST[b.status][0]}</Status>}
                />
                <T v="bodyS" c="ink-muted" tabular>
                  {view === 'today' ? fmtTime(b.at) : `${fmtDateLong(b.at)} · ${fmtTime(b.at)}`} · {b.party} guests · {b.tableId ? `Table ${tableLabel(b.tableId)}` : 'Table not set'}
                </T>
                <Actions>
                  {b.status === 'requested' && (
                    <Button size="sm" icon={(p) => <Check {...p} />} label="Confirm" onPress={() => { setBookingStatus(b.id, 'confirmed'); toast(`Booking for ${b.name} confirmed.`) }} />
                  )}
                  {['confirmed', 'arrived'].includes(b.status) && view === 'today' && <Button size="sm" label="Seat party" onPress={() => seat(b)} />}
                  {['requested', 'confirmed'].includes(b.status) && (
                    <Button size="sm" variant="ghost" label="Cancel" accessibilityLabel={`Cancel booking for ${b.name}`} onPress={() => { const prev = b.status; setBookingStatus(b.id, 'cancelled'); toast(`Booking for ${b.name} cancelled.`, { action: 'Undo', onAction: () => setBookingStatus(b.id, prev) }) }} />
                  )}
                  {b.status === 'confirmed' && view === 'today' && (
                    <Button size="sm" variant="ghost" label="No-show" accessibilityLabel={`Mark ${b.name} as a no-show`} onPress={() => { const prev = b.status; setBookingStatus(b.id, 'no_show'); toast(`${b.name} marked as a no-show.`, { action: 'Undo', onAction: () => setBookingStatus(b.id, prev) }) }} />
                  )}
                </Actions>
              </Item>
            ))
          )}
        </Card>
      ) : (
        <Card>
          {waiting.length === 0 ? (
            <Empty art="chiya" title="No one's waiting." body="Walk-ins who join the waitlist show here with their wait so far." />
          ) : (
            waiting.map((w, i) => (
              <Item key={w.id} last={i === waiting.length - 1}>
                <Split
                  left={
                    <>
                      <T v="bodySM">{i + 1}. {w.name}</T>
                      <T v="caption" c="ink-muted" tabular>
                        {w.party} guests · waiting {mins(w.joinedAt)} of {w.quoted} min quoted
                      </T>
                    </>
                  }
                  right={w.status === 'notified' ? <Status token="accent" live>Told table is ready</Status> : <Status token="pop-sky">Waiting</Status>}
                />
                <Actions>
                  {w.status === 'waiting' && (
                    <Button size="sm" icon={(p) => <Bell {...p} />} label="Table ready" accessibilityLabel={`Tell ${w.name} their table is ready`} onPress={() => { setWaitStatus(w.id, 'notified'); toast(`${w.name} emailed that their table is ready.`) }} />
                  )}
                  <Button size="sm" label="Mark seated" accessibilityLabel={`Mark ${w.name} seated`} onPress={() => { setWaitStatus(w.id, 'seated'); toast(`${w.name} seated.`) }} />
                  <Button size="sm" variant="ghost" label="Mark left" accessibilityLabel={`Mark ${w.name} as left`} onPress={() => { const prev = w.status; setWaitStatus(w.id, 'left'); toast(`${w.name} left the waitlist.`, { action: 'Undo', onAction: () => setWaitStatus(w.id, prev) }) }} />
                </Actions>
              </Item>
            ))
          )}
        </Card>
      )}

      <NewBooking open={add} onClose={() => setAdd(false)} />
      <NewWait open={wait} onClose={() => setWait(false)} />
    </Screen>
  )
}
