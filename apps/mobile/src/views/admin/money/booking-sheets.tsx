import { useMemo, useState } from 'react'
import { addBooking, addWait, fmtDateLong, useStore } from '@resto/core'
import { Button, Field, Input, Select, Sheet, Stepper, toast } from '@/components'
import { useChanged } from '@/lib/hooks'
import { digits, inDays } from './common'

const slotsFor = (opens: string, closes: string) => {
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  const a = toMin(opens)
  let b = toMin(closes)
  if (b <= a) b += 24 * 60
  const out: string[] = []
  for (let m = a; m <= b - 30; m += 30) {
    const x = m % (24 * 60)
    out.push(`${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`)
  }
  return out.length ? out : ['19:30']
}

export function NewBooking({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore()
  const slots = useMemo(() => slotsFor(s.settings.opensAt, s.settings.closesAt), [s.settings.opensAt, s.settings.closesAt])
  const blank = { name: '', email: '', party: 2, date: inDays(0), time: slots.includes('19:30') ? '19:30' : slots[0]!, tableId: '', note: '' }
  const [f, setF] = useState(blank)
  const fresh = useChanged(open)
  if (fresh) {
    if (open) setF({ ...blank, date: inDays(0) })
  }
  const days = Array.from({ length: 31 }, (_, i) => {
    const d = inDays(i)
    return { value: d, label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : fmtDateLong(`${d}T12:00`) }
  })
  const ok = f.name.trim() && /\S+@\S+\.\S+/.test(f.email)
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="New booking"
      sub="The guest gets a confirmation email and a reminder on the day."
      footer={
        <Button
          block
          variant="primary"
          label="Save booking"
          disabled={!ok}
          onPress={() => {
            addBooking({ name: f.name.trim(), email: f.email.trim(), party: f.party, at: new Date(`${f.date}T${f.time}`).toISOString(), tableId: f.tableId || undefined, status: 'confirmed', note: f.note.trim() || undefined })
            toast(`Booking for ${f.name.trim()} saved.`)
            onClose()
          }}
        />
      }
    >
      <Field label="Name">
        <Input value={f.name} onChangeText={(v) => setF({ ...f, name: v })} autoCapitalize="words" accessibilityLabel="Name" />
      </Field>
      <Field label="Email">
        <Input value={f.email} onChangeText={(v) => setF({ ...f, email: v })} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} accessibilityLabel="Email" />
      </Field>
      <Field label="Party size">
        <Stepper value={f.party} onChange={(v) => setF({ ...f, party: v, tableId: '' })} min={1} max={60} label="Party size" />
      </Field>
      <Field label="Date">
        <Select label="Date" value={f.date} options={days} onChange={(v) => setF({ ...f, date: v })} />
      </Field>
      <Field label="Time">
        <Select label="Time" value={f.time} options={slots.map((t) => ({ value: t, label: t }))} onChange={(v) => setF({ ...f, time: v })} />
      </Field>
      <Field label="Table">
        <Select label="Table" value={f.tableId} options={[{ value: '', label: 'Decide on the day' }, ...s.tables.filter((t) => t.seats >= f.party).map((t) => ({ value: t.id, label: `Table ${t.label} · ${t.seats} seats` }))]} onChange={(v) => setF({ ...f, tableId: v })} />
      </Field>
      <Field label="Note">
        <Input value={f.note} onChangeText={(v) => setF({ ...f, note: v })} placeholder="Birthday, allergies, seating wishes" accessibilityLabel="Note" />
      </Field>
    </Sheet>
  )
}

export function NewWait({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState('')
  const [party, setParty] = useState(2)
  const [quoted, setQuoted] = useState('15')
  const fresh = useChanged(open)
  if (fresh) {
    if (open) {
      setName('')
      setParty(2)
      setQuoted('15')
    }
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Add to the waitlist"
      footer={
        <Button
          block
          variant="primary"
          label="Add party"
          disabled={!name.trim() || quoted === ''}
          onPress={() => {
            addWait(name.trim(), party, Number(quoted))
            toast(`${name.trim()} added to the waitlist.`)
            onClose()
          }}
        />
      }
    >
      <Field label="Name">
        <Input value={name} onChangeText={setName} autoCapitalize="words" accessibilityLabel="Name" />
      </Field>
      <Field label="Party size">
        <Stepper value={party} onChange={setParty} min={1} max={60} label="Party size" />
      </Field>
      <Field label="Quoted wait, minutes">
        <Input value={quoted} onChangeText={(v) => setQuoted(digits(v))} keyboardType="number-pad" accessibilityLabel="Quoted wait in minutes" />
      </Field>
    </Sheet>
  )
}
