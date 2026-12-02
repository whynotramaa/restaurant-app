'use client'

import { useState } from 'react'
import { PartyPopper, Plus } from 'lucide-react'
import { ART, deleteSpecial, fmtDateLong, fmtTime, upsertSpecial, useStore, type Art as ArtName, type Special } from '@resto/core'
import { Art, Button, Card, Empty, PageHead, toast } from '@/components/ui'
import { EditDialog, type Edit } from '@/components/edit-dialog'

const pad = (n: number) => String(n).padStart(2, '0')
const parts = (iso: string) => {
  const d = new Date(iso)
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` }
}

export default function Events() {
  const s = useStore()
  const [edit, setEdit] = useState<Edit>()
  const booked = (id: string) => s.bookings.filter((b) => b.specialId === id && b.status !== 'cancelled').reduce((a, b) => a + b.party, 0)
  const open = (sp?: Special) => {
    const p = parts(sp?.at ?? new Date(Date.now() + 7 * 86_400_000).toISOString())
    setEdit({
      title: sp ? sp.title : 'New event',
      fields: [
        { key: 'title', label: 'Name', placeholder: 'Momo night' },
        { key: 'body', label: 'What happens', placeholder: 'Every momo on the menu, folded in front of you.' },
        { key: 'date', label: 'Date', type: 'date' },
        { key: 'time', label: 'Starts at', type: 'time' },
        { key: 'seats', label: 'Seats', type: 'number' },
        { key: 'art', label: 'Drawing', type: 'select', options: Object.keys(ART).map((a) => ({ value: a, label: a[0]!.toUpperCase() + a.slice(1) })) },
      ],
      values: { title: sp?.title ?? '', body: sp?.body ?? '', date: p.date, time: sp ? p.time : '19:00', seats: String(sp?.seats ?? 30), art: sp?.art ?? 'momo' },
      save: (v) => {
        const at = new Date(`${v.date}T${v.time}:00`)
        if (Number.isNaN(at.getTime())) {
          toast('Pick a date and a start time.', { tone: 'danger' })
          return false
        }
        upsertSpecial({ id: sp?.id ?? `sp-${Date.now().toString(36)}`, title: v.title!.trim(), body: (v.body ?? '').trim(), at: at.toISOString(), seats: Math.max(1, Number(v.seats) || 1), art: (v.art || 'momo') as ArtName })
        toast('Event saved. Users can book it now.', { tone: 'success' })
      },
      remove: sp ? () => { deleteSpecial(sp.id); toast('Event removed.') } : undefined,
    })
  }
  return (
    <div className="a-page">
      <PageHead title="Events" sub="Special nights users can book from the app and guest web." actions={<Button variant="primary" icon={<Plus />} onClick={() => open()}>New event</Button>} />
      <Card>
        {s.specials.length ? (
          <div className="a-list">
            {s.specials.map((sp) => (
              <button key={sp.id} type="button" className="a-list-row" onClick={() => open(sp)}>
                <span className="a-item-thumb t-rose"><Art name={sp.art} /></span>
                <div className="a-cell-main a-grow"><strong>{sp.title}</strong><span className="a-small a-muted">{fmtDateLong(sp.at)}, {fmtTime(sp.at)}</span></div>
                <span>{booked(sp.id)} of {sp.seats} seats</span>
              </button>
            ))}
          </div>
        ) : (
          <Empty icon={<PartyPopper />} title="No events planned" body="Add a special night and users can book seats for it." />
        )}
      </Card>
    </div>
  )
}
