'use client'

import { useEffect, useState } from 'react'
import { Plus, Bell, Check, Users } from 'lucide-react'
import { useStore, setBookingStatus, addBooking, setWaitStatus, addWait, openTable } from '@resto/core'
import { fmtTime, fmtDateLong, daysFrom, mins } from '@resto/core'
import { PageHead, Button, Status, Empty, Dialog, Field, Tabs, toast, tone } from '@/components/ui'
import type { Booking } from '@resto/core'

const ST: Record<Booking['status'], [string, string]> = {
  requested: ['Requested', tone.butter],
  confirmed: ['Confirmed', tone.sky],
  arrived: ['Arrived', tone.accent],
  seated: ['Seated', tone.success],
  cancelled: ['Cancelled', tone.muted],
  no_show: ['No-show', tone.danger],
}

export default function Bookings() {
  const s = useStore()
  const [view, setView] = useState<'today' | 'upcoming' | 'waitlist'>('today')
  const [add, setAdd] = useState(false)
  const [wait, setWait] = useState(false)
  const today = s.bookings.filter((b) => daysFrom(b.at) === 0).sort((a, b) => a.at.localeCompare(b.at))
  const upcoming = s.bookings.filter((b) => daysFrom(b.at) > 0).sort((a, b) => a.at.localeCompare(b.at))
  const waiting = s.waitlist.filter((w) => w.status === 'waiting' || w.status === 'notified')
  const list = view === 'today' ? today : upcoming
  const covers = today.filter((b) => !['cancelled', 'no_show'].includes(b.status)).reduce((a, b) => a + b.party, 0)

  const seat = (b: Booking) => {
    if (b.tableId) {
      const t = s.tables.find((x) => x.id === b.tableId)
      if (t && (t.state === 'reserved' || t.state === 'free')) openTable(t.id, b.party)
    }
    setBookingStatus(b.id, 'seated')
    toast(`${b.name} seated${b.tableId ? ` at Table ${s.tables.find((x) => x.id === b.tableId)?.label}` : ''}.`)
  }

  return (
    <div className="a-page">
      <PageHead
        title="Bookings"
        sub={`${today.length} bookings today for ${covers} guests, and ${waiting.length} parties waiting for a table.`}
        actions={
          <>
            <Button icon={<Users />} onClick={() => setWait(true)}>
              Add to waitlist
            </Button>
            <Button variant="primary" icon={<Plus />} onClick={() => setAdd(true)}>
              New booking
            </Button>
          </>
        }
      />
      <Tabs label="Bookings" value={view} onChange={setView} items={[{ value: 'today', label: 'Today', count: today.length }, { value: 'upcoming', label: 'Upcoming', count: upcoming.length }, { value: 'waitlist', label: 'Waitlist', count: waiting.length }]} />

      {view !== 'waitlist' ? (
        <div className="a-card is-flush">
          {list.length === 0 ? (
            <Empty art="bell" title={view === 'today' ? 'No bookings today.' : 'Nothing booked ahead.'} body="Guests book from Puzzles' page. You can also add phone bookings here." />
          ) : (
            <div className="a-table-wrap">
              <table className="a-table">
                <thead>
                  <tr>
                    <th>Guest</th>
                    <th>{view === 'today' ? 'Time' : 'Date'}</th>
                    <th className="is-num">Party</th>
                    <th>Table</th>
                    <th>Status</th>
                    <th className="is-actions"><span className="a-sr">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((b) => (
                    <tr key={b.id} className={['cancelled', 'no_show'].includes(b.status) ? 'is-muted' : ''}>
                      <td>
                        <div className="a-cell-main">
                          <strong>{b.name}</strong>
                          <span>{b.note ?? b.email}</span>
                        </div>
                      </td>
                      <td className="a-num">{view === 'today' ? fmtTime(b.at) : `${fmtDateLong(b.at)} · ${fmtTime(b.at)}`}</td>
                      <td className="is-num">{b.party}</td>
                      <td>{b.tableId ? `Table ${s.tables.find((t) => t.id === b.tableId)?.label}` : <span className="a-faint">Not set</span>}</td>
                      <td>
                        <Status c={ST[b.status][1]}>{ST[b.status][0]}</Status>
                      </td>
                      <td className="is-actions">
                        {b.status === 'requested' && (
                          <Button size="xs" icon={<Check />} onClick={() => { setBookingStatus(b.id, 'confirmed'); toast(`Booking for ${b.name} confirmed.`) }}>
                            Confirm
                          </Button>
                        )}
                        {['confirmed', 'arrived'].includes(b.status) && view === 'today' && (
                          <Button size="xs" onClick={() => seat(b)}>
                            Seat
                          </Button>
                        )}
                        {['requested', 'confirmed'].includes(b.status) && (
                          <Button size="xs" variant="ghost" onClick={() => { const prev = b.status; setBookingStatus(b.id, 'cancelled'); toast(`Booking for ${b.name} cancelled.`, { action: 'Undo', onAction: () => setBookingStatus(b.id, prev) }) }}>
                            Cancel
                          </Button>
                        )}
                        {b.status === 'confirmed' && view === 'today' && (
                          <Button size="xs" variant="ghost" onClick={() => { const prev = b.status; setBookingStatus(b.id, 'no_show'); toast(`${b.name} marked as a no-show.`, { action: 'Undo', onAction: () => setBookingStatus(b.id, prev) }) }}>
                            No-show
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="a-card is-flush">
          {waiting.length === 0 ? (
            <Empty art="chiya" title="No one's waiting." body="Walk-ins who join the waitlist show here with their wait so far." />
          ) : (
            <div className="a-list">
              {waiting.map((w, i) => (
                <div key={w.id} className="a-list-row a-wait-row">
                  <span className="a-wait-pos" aria-label={`Position ${i + 1}`}>{i + 1}</span>
                  <div className="a-cell-main a-grow">
                    <strong>{w.name}</strong>
                    <span className="a-num">
                      {w.party} guests · waiting {mins(w.joinedAt)} of {w.quoted} min quoted
                    </span>
                  </div>
                  <div className="a-wait-actions">
                    {w.status === 'notified' ? <Status c={tone.accent} live>Told table is ready</Status> : <Status c={tone.sky}>Waiting</Status>}
                    {w.status === 'waiting' && (
                      <Button size="xs" icon={<Bell />} onClick={() => { setWaitStatus(w.id, 'notified'); toast(`${w.name} emailed that their table is ready.`) }}>
                        Table ready
                      </Button>
                    )}
                    <Button size="xs" onClick={() => { setWaitStatus(w.id, 'seated'); toast(`${w.name} seated.`) }}>
                      Seated
                    </Button>
                    <Button size="xs" variant="ghost" onClick={() => { const prev = w.status; setWaitStatus(w.id, 'left'); toast(`${w.name} left the waitlist.`, { action: 'Undo', onAction: () => setWaitStatus(w.id, prev) }) }}>
                      Left
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <NewBooking open={add} onClose={() => setAdd(false)} />
      <NewWait open={wait} onClose={() => setWait(false)} />
    </div>
  )
}

function NewBooking({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState({ name: '', email: '', party: '2', date: '', time: '19:30', tableId: '', note: '' })
  useEffect(() => {
    if (open) setF({ name: '', email: '', party: '2', date: new Date().toISOString().slice(0, 10), time: '19:30', tableId: '', note: '' })
  }, [open])
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="New booking"
      sub="The guest gets a confirmation email and a reminder on the day."
      onSubmit={() => {
        addBooking({ name: f.name, email: f.email, party: Number(f.party), at: new Date(`${f.date}T${f.time}`).toISOString(), tableId: f.tableId || undefined, status: 'confirmed', note: f.note || undefined })
        toast(`Booking for ${f.name} saved.`)
        onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">Save booking</Button>
        </>
      }
    >
      <div className="a-form">
        <Field label="Name" htmlFor="b-name">
          <input id="b-name" className="a-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required autoFocus />
        </Field>
        <Field label="Email" htmlFor="b-email">
          <input id="b-email" className="a-input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
        </Field>
        <Field label="Date" htmlFor="b-date">
          <input id="b-date" className="a-input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} required />
        </Field>
        <Field label="Time" htmlFor="b-time">
          <input id="b-time" className="a-input" type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} required />
        </Field>
        <Field label="Party size" htmlFor="b-party">
          <input id="b-party" className="a-input" type="number" min={1} max={60} value={f.party} onChange={(e) => setF({ ...f, party: e.target.value })} required />
        </Field>
        <Field label="Table" htmlFor="b-table">
          <select id="b-table" className="a-select" value={f.tableId} onChange={(e) => setF({ ...f, tableId: e.target.value })}>
            <option value="">Decide on the day</option>
            {s.tables.filter((t) => t.seats >= Number(f.party)).map((t) => (
              <option key={t.id} value={t.id}>
                Table {t.label} · {t.seats} seats
              </option>
            ))}
          </select>
        </Field>
        <Field label="Note" htmlFor="b-note" full>
          <input id="b-note" className="a-input" placeholder="Birthday, allergies, seating wishes" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </Field>
      </div>
    </Dialog>
  )
}

function NewWait({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState('')
  const [party, setParty] = useState('2')
  const [quoted, setQuoted] = useState('15')
  useEffect(() => {
    if (open) {
      setName('')
      setParty('2')
      setQuoted('15')
    }
  }, [open])
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add to the waitlist"
      onSubmit={() => {
        addWait(name, Number(party), Number(quoted))
        toast(`${name} added to the waitlist.`)
        onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">Add party</Button>
        </>
      }
    >
      <div className="a-form">
        <Field label="Name" htmlFor="w-name" full>
          <input id="w-name" className="a-input" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
        </Field>
        <Field label="Party size" htmlFor="w-party">
          <input id="w-party" className="a-input" type="number" min={1} value={party} onChange={(e) => setParty(e.target.value)} required />
        </Field>
        <Field label="Quoted wait, minutes" htmlFor="w-quote">
          <input id="w-quote" className="a-input" type="number" min={0} value={quoted} onChange={(e) => setQuoted(e.target.value)} required />
        </Field>
      </div>
    </Dialog>
  )
}
