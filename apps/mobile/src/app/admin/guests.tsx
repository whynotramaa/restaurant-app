import { useState } from 'react'
import { View } from 'react-native'
import { Check, Download, Gift, Star, Users } from '@/components/icons'
import { fmtDate, giveBonus, resolveFeedback, since, type Guest } from '@resto/core'
import { Avatar, Button, Empty, Field, Input, ListCard, Pill, Row, Screen, SearchInput, Segmented, Sheet, Stat, Status, T, toast } from '@/components'
import { useTheme } from '@/theme'
import { useMe } from '@/lib/session'
import { useMoney } from '@/lib/money'
import { shareCsv } from '@/views/admin/csv'
import { Kv } from '@/views/admin/insights/kv'
import { Stars } from '@/views/admin/insights/stars'

export default function Guests() {
  const { s, owner } = useMe()
  const { m } = useMoney()
  const { c } = useTheme()
  const [view, setView] = useState<'guests' | 'feedback'>('guests')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<Guest | null>(null)
  const [bonus, setBonus] = useState<Guest | null>(null)
  const [points, setPoints] = useState('100')
  const [reason, setReason] = useState('')
  const list = s.guests.filter((g) => `${g.name} ${g.email} ${g.phone ?? ''}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.lastVisit.localeCompare(a.lastVisit))
  const regulars = s.guests.filter((g) => g.tags.includes('Regular')).length
  const avg = s.feedback.length ? s.feedback.reduce((a, f) => a + f.rating, 0) / s.feedback.length : 0
  const low = s.feedback.filter((f) => f.rating <= s.settings.lowRatingThreshold && !f.resolved)
  const foot = (t: string) => <T v="caption" c="ink-muted">{t}</T>

  const exportGuests = () =>
    shareCsv('puzzles-guests.csv', [['Name', 'Email', 'Phone', 'Visits', 'Spend', 'Points', 'Last visit', 'Marketing consent'], ...s.guests.map((g) => [g.name, g.email, g.phone ?? '', g.visits, g.spend / 100, g.points, g.lastVisit.slice(0, 10), g.consent ? 'Yes' : 'No'])])

  const startBonus = (g: Guest) => {
    setPoints('100')
    setReason('')
    setOpen(null)
    setBonus(g)
  }

  return (
    <Screen back="More" title="Guests" sub="Members, visits, points and reviews.">
      {owner ? <Button label="Export guests" icon={(p) => <Download {...p} />} onPress={exportGuests} block /> : null}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Stat label="Guests" value={String(s.guests.length)} foot={foot(`${s.guests.filter((g) => g.consent).length} agreed to emails`)} />
        </View>
        <View style={{ flex: 1 }}>
          <Stat label="Regulars" value={String(regulars)} foot={foot('More than 15 visits')} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Stat label="Average rating" value={avg.toFixed(1)} foot={foot(`From ${s.feedback.length} reviews`)} />
        </View>
        <View style={{ flex: 1 }}>
          <Stat label="Low ratings to answer" value={String(low.length)} foot={foot(`${s.settings.lowRatingThreshold} stars or fewer`)} />
        </View>
      </View>

      <Segmented label="Guests" value={view} onChange={setView} block items={[{ value: 'guests', label: 'Guests', count: s.guests.length }, { value: 'feedback', label: 'Feedback', count: s.feedback.length }]} />
      {view === 'guests' ? <SearchInput value={q} onChange={setQ} placeholder="Name, email or phone" /> : null}

      {view === 'guests' ? (
        list.length === 0 ? (
          <ListCard>
            <Empty icon={(p) => <Users {...p} />} title="No guest matches." body={`Nothing matches “${q}”.`} />
          </ListCard>
        ) : (
          <ListCard>
            {list.map((g, i) => (
              <Row
                key={g.id}
                last={i === list.length - 1}
                onPress={() => setOpen(g)}
                accessibilityLabel={`Open ${g.name}`}
                left={<Avatar name={g.name} />}
                title={g.name}
                sub={`${g.visits} visits · ${m(g.spend)} · ${g.points} points · ${since(g.lastVisit)}`}
              />
            ))}
          </ListCard>
        )
      ) : (
        <ListCard>
          {s.feedback.length === 0 ? <Empty icon={(p) => <Star {...p} />} title="No feedback yet." body="Ratings from guests appear here as they leave them." /> : null}
          {s.feedback.map((f, i) => {
            const bad = f.rating <= s.settings.lowRatingThreshold
            return (
              <View key={f.id} style={{ gap: 8, paddingVertical: 14, borderBottomWidth: i === s.feedback.length - 1 ? 0 : 1, borderBottomColor: c.line }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <Stars n={f.rating} />
                  {bad ? f.resolved ? <Status token="success">Answered</Status> : <Status token="danger" live>Needs a reply</Status> : null}
                </View>
                <T v="caption" c="ink-muted">{`${f.guest} · Table ${f.table} · ${fmtDate(f.at)}`}</T>
                <T v="body">{`“${f.comment}”`}</T>
                {bad && !f.resolved ? (
                  <Button size="sm" label="Mark answered" icon={(p) => <Check {...p} />} onPress={() => { resolveFeedback(f.id); toast('Marked as answered.') }} />
                ) : null}
              </View>
            )
          })}
        </ListCard>
      )}

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.name} sub={open?.email}>
        {open ? (
          <View style={{ gap: 4 }}>
            {open.phone ? <Kv label="Phone" value={open.phone} /> : null}
            <Kv label="Visits" value={String(open.visits)} />
            <Kv label="Spend" value={m(open.spend)} />
            <Kv label="Points" value={String(open.points)} strong />
            <Kv label="Last visit" value={`${fmtDate(open.lastVisit)} · ${since(open.lastVisit)}`} />
            <Kv label="First visit" value={fmtDate(open.firstVisit)} />
            <Kv label="Marketing emails" value={open.consent ? 'Agreed' : 'Not agreed'} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 8 }}>
              {open.tags.map((t) => (
                <Pill key={t}>{t}</Pill>
              ))}
            </View>
            {open.notes ? <T v="bodyS" c="ink-muted">{open.notes}</T> : null}
            {owner ? (
              <View style={{ paddingTop: 12 }}>
                <Button label="Give bonus points" icon={(p) => <Gift {...p} />} onPress={() => startBonus(open)} block />
              </View>
            ) : null}
          </View>
        ) : null}
      </Sheet>

      <Sheet
        open={!!bonus}
        onClose={() => setBonus(null)}
        title={`Give points to ${bonus?.name}`}
        sub={`${bonus?.points} points now. Bonus points are logged with your name.`}
        footer={
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Button variant="ghost" label="Cancel" onPress={() => setBonus(null)} block />
            </View>
            <View style={{ flex: 2 }}>
              <Button
                variant="primary"
                label={`Give ${points} points`}
                disabled={!(Number(points) > 0) || !reason.trim()}
                block
                onPress={() => {
                  if (!bonus) return
                  giveBonus(bonus.id, Number(points), reason)
                  toast(`${points} points added for ${bonus.name}.`)
                  setBonus(null)
                }}
              />
            </View>
          </View>
        }
      >
        <View style={{ gap: 16 }}>
          <Field label="Points">
            <Input value={points} onChangeText={(t) => setPoints(t.replace(/[^0-9]/g, ''))} keyboardType="number-pad" accessibilityLabel="Points" />
          </Field>
          <Field label="Reason">
            <Input value={reason} onChangeText={setReason} placeholder="Tenth visit" accessibilityLabel="Reason" />
          </Field>
        </View>
      </Sheet>
    </Screen>
  )
}
