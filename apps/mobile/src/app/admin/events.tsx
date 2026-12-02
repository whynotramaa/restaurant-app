import { useState } from 'react'
import { Plus } from '@/components/icons'
import { ART, deleteSpecial, fmtDateLong, fmtTime, upsertSpecial, useStore, type Art as ArtName, type Special } from '@resto/core'
import { Art, Button, Card, Empty, ListCard, Row, Screen, toast } from '@/components'
import { EditSheet, type Edit } from '@/views/admin/edit-sheet'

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
        { key: 'date', label: 'Date', placeholder: 'YYYY-MM-DD' },
        { key: 'time', label: 'Starts at', placeholder: '19:00' },
        { key: 'seats', label: 'Seats', type: 'number' },
        { key: 'art', label: 'Drawing', type: 'select', options: Object.keys(ART).map((a) => ({ value: a, label: a[0]!.toUpperCase() + a.slice(1) })) },
      ],
      values: { title: sp?.title ?? '', body: sp?.body ?? '', date: p.date, time: sp ? p.time : '19:00', seats: String(sp?.seats ?? 30), art: sp?.art ?? 'momo' },
      save: (v) => {
        const at = new Date(`${v.date}T${v.time}:00`)
        if (Number.isNaN(at.getTime()) || parts(at.toISOString()).date !== v.date) {
          toast('Write the date as 2026-12-24 and the time as 19:00.', { tone: 'danger' })
          return false
        }
        if (at.getTime() < Date.now()) {
          toast('That time has passed. Pick a date in the future.', { tone: 'danger' })
          return false
        }
        upsertSpecial({ id: sp?.id ?? `sp-${Date.now().toString(36)}`, title: v.title!.trim(), body: v.body!.trim(), at: at.toISOString(), seats: Math.max(1, Number(v.seats) || 1), art: v.art as ArtName })
        toast('Event saved. Users can book it now.')
      },
      remove: sp ? () => { deleteSpecial(sp.id); toast('Event removed.') } : undefined,
    })
  }
  return (
    <Screen title="Events" back="More" sub="Special nights guests can book." actions={<Button variant="primary" label="New" icon={(p) => <Plus {...p} />} onPress={() => open()} />}>
      {s.specials.length ? (
        <ListCard>
          {s.specials.map((sp, i) => <Row key={sp.id} last={i === s.specials.length - 1} left={<Art name={sp.art} size={40} />} title={sp.title} sub={`${fmtDateLong(sp.at)}, ${fmtTime(sp.at)} · ${booked(sp.id)} of ${sp.seats} seats booked`} onPress={() => open(sp)} />)}
        </ListCard>
      ) : (
        <Card><Empty art="bell" title="No events planned" body="Add a special night and users can book seats for it." /></Card>
      )}
      <EditSheet edit={edit} onClose={() => setEdit(undefined)} />
    </Screen>
  )
}
