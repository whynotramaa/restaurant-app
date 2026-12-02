import { useMemo, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { AppWindow, Moon, Shuffle, Sun, Trees } from '@/components/icons'
import { bookTable, fmtDateLong, fmtTime, fmtWeekday, SEATING, type Seating } from '@resto/core'
import { radius, touch } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Banner, Chip, Field, Food, Input, Press, SlideAction, Stepper, T, toast } from '@/components'
import { useUser } from '@/lib/session'
import { useLayout } from '@/lib/hooks'
import { monthDayLabel } from '@/views/user/kit'

const pad = (n: number) => String(n).padStart(2, '0')
const SEAT_ICON: Record<Seating, typeof Sun> = { any: Shuffle, window: AppWindow, outdoor: Trees, rooftop: Sun, quiet: Moon }
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function timesFor(day: Date, opens: string, closes: string) {
  const [oh, om] = opens.split(':').map(Number)
  const [ch, cm] = closes.split(':').map(Number)
  const t = new Date(day)
  t.setHours(oh!, om!, 0, 0)
  const end = new Date(day)
  end.setHours(ch! - 1, cm!, 0, 0)
  const out: string[] = []
  while (t <= end) {
    if (t.getTime() > Date.now() + 30 * 60_000) out.push(t.toISOString())
    t.setMinutes(t.getMinutes() + 30)
  }
  return out
}

function Label({ children, aside }: { children: string; aside?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
      <T v="cardTitle">{children}</T>
      {aside ? <T v="caption" c="ink-muted">{aside}</T> : null}
    </View>
  )
}

export function BookForm({ special, onBooked }: { special?: string; onBooked: () => void }) {
  const { s, user } = useUser()
  const { c } = useTheme()
  const { width, gutter } = useLayout()
  const cell = (width - gutter * 2 - 24) / 4
  const sp = s.specials.find((x) => x.id === special)
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() + i)
    return d
  }), [])
  const [day, setDay] = useState(0)
  const times = timesFor(days[day]!, s.settings.opensAt, s.settings.closesAt)
  const [at, setAt] = useState<string>()
  const [party, setParty] = useState(user?.party ?? 2)
  const [seating, setSeating] = useState<Seating>(user?.seating ?? 'any')
  const [occasion, setOccasion] = useState('')
  const [note, setNote] = useState('')
  if (!user) return null
  const picked = days[day]!
  const remember = user.occasions.filter((o) => o.date === `${pad(picked.getMonth() + 1)}-${pad(picked.getDate())}`)
  const when = sp ? sp.at : at
  const lunch = times.filter((x) => new Date(x).getHours() < 16)
  const dinner = times.filter((x) => new Date(x).getHours() >= 16)
  const summary = when ? `${fmtWeekday(when)} ${fmtTime(when)} · ${party}` : ''

  const submit = () => {
    const r = bookTable({ at: when!, party, seating, occasion: occasion || undefined, note: note.trim() || undefined, specialId: sp?.id })
    if (!r.ok) return toast(r.msg, { tone: 'danger' })
    toast(r.msg)
    setTimeout(onBooked, 700)
  }

  const slot = (x: string) => {
    const on = at === x
    return (
      <Press key={x} onPress={() => { setAt(x) }} scale={0.97} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={fmtTime(x)} style={{ width: cell, height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accent : c.surface, borderWidth: 1, borderColor: on ? c.accent : c.line }}>
        <T v="bodySM" color={on ? c['on-accent'] : c.ink} tabular>{fmtTime(x)}</T>
      </Press>
    )
  }
  const row = (label: string, list: string[]) =>
    list.length ? (
      <View style={{ gap: 8 }}>
        <T v="caption" c="ink-muted">{label}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{list.map(slot)}</View>
      </View>
    ) : null

  return (
    <View style={{ gap: 28 }}>
      {sp ? (
        <View style={{ alignItems: 'center', gap: 12 }}>
          <Food art={sp.art} size={180} />
          <T v="body" c="ink-muted" align="center">{sp.body}</T>
        </View>
      ) : (
        <View style={{ gap: 16 }}>
          <Label aside={MON[picked.getMonth()]}>When</Label>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -gutter }} contentContainerStyle={{ gap: 8, paddingHorizontal: gutter }}>
            {days.map((d, i) => {
              const on = day === i
              return (
                <Press key={i} onPress={() => { setDay(i); setAt(undefined) }} scale={0.97} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : fmtDateLong(d.toISOString())} style={{ width: 56, height: 72, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: on ? c['accent-soft'] : c.surface, borderWidth: 1, borderColor: on ? c['accent-soft'] : c.line }}>
                  <T v="caption" color={on ? c['accent-ink'] : c['ink-muted']}>{i === 0 ? 'Today' : fmtWeekday(d.toISOString())}</T>
                  <T v="title" color={on ? c['accent-ink'] : c.ink} tabular>{d.getDate()}</T>
                </Press>
              )
            })}
          </ScrollView>
          {times.length ? (
            <>
              {row('Lunch', lunch)}
              {row('Dinner', dinner)}
            </>
          ) : (
            <Banner body="No times left that day. Pick another." />
          )}
        </View>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: touch.staff }}>
        <View style={{ flex: 1 }}>
          <T v="cardTitle">Guests</T>
          <T v="caption" c="ink-muted">Over 12? Call us and we set up the long table.</T>
        </View>
        <Stepper label="Guests" value={party} min={1} max={30} onChange={(n) => { setParty(n) }} />
      </View>

      <View style={{ gap: 10 }}>
        <Label>Seating</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(Object.keys(SEATING) as Seating[]).map((k) => {
            const I = SEAT_ICON[k]
            const on = seating === k
            return (
              <Press key={k} onPress={() => { setSeating(k) }} scale={0.97} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={SEATING[k]} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: on ? c['accent-soft'] : c.surface, borderWidth: 1, borderColor: on ? c['accent-soft'] : c.line }}>
                <I size={16} color={on ? c['accent-ink'] : c['ink-muted']} />
                <T v="bodySM" color={on ? c['accent-ink'] : c.ink}>{SEATING[k]}</T>
              </Press>
            )
          })}
        </View>
      </View>

      <Field label="Occasion" help={remember.length ? `${remember.map((o) => `${o.label} on ${monthDayLabel(o.date)}`).join(', ')}. We will have something ready.` : 'Optional.'}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[...new Set([...user.occasions.map((o) => o.label), 'Birthday', 'Anniversary', 'Business'])].map((o) => <Chip key={o} label={o} selected={occasion === o} onPress={() => setOccasion(occasion === o ? '' : o)} />)}
        </View>
      </Field>
      <Field label="Note">
        <Input value={note} onChangeText={setNote} placeholder="High chair, wheelchair access, a cake" accessibilityLabel="Note" />
      </Field>
      <SlideAction height={64} label={`Slide to book · ${summary}`} doneLabel="Table booked" disabled={!when} disabledLabel="Pick a time first" onCommit={submit} />
    </View>
  )
}
