import { useState } from 'react'
import { Check, Landmark, Plus } from '@/components/icons'
import { closeDay, fmtDateLong, fmtDateTime, money, todayClearance, useStore, type Clearance } from '@resto/core'
import { Banner, Button, Card, Empty, Row, ListCard, Screen, Section, SlideAction, Status, T, toast } from '@/components'
import { useTheme } from '@/theme'
import { DepositSheet, MethodCard } from '@/views/admin/money/clearance-parts'

export default function ClearancePage() {
  const { c } = useTheme()
  const s = useStore()
  const today = todayClearance(s)
  const days: Clearance[] = [today, ...s.clearances.filter((d) => d.date !== today.date)].sort((a, b) => b.date.localeCompare(a.date))
  const [sel, setSel] = useState(days[1]?.closed === false ? days[1].date : today.date)
  const day = days.find((d) => d.date === sel) ?? today
  const [deposit, setDeposit] = useState(false)
  const pending = day.lines.some((l) => l.status === 'pending')
  const isToday = day.date === today.date

  return (
    <Screen
      back="More"
      title="Close the day"
      sub="Match what each payment method recorded against what actually arrived: cash counted, card and QR settlements. Closing a day locks its bills."
      footer={
        !day.closed ? (
          <SlideAction
            key={day.date}
            label={`Slide to close ${isToday ? 'today' : 'this day'}`}
            doneLabel="Day closed"
            disabled={pending}
            disabledLabel="Clear or flag every method first"
            onCommit={() => {
              closeDay(day.date)
              toast(`${fmtDateLong(day.date)} closed. The owner gets the summary by email.`)
            }}
          />
        ) : undefined
      }
    >
      <Section title="Days">
        <ListCard>
          {days.map((d, i) => {
            const flagged = d.lines.some((l) => l.status === 'flagged')
            const total = d.lines.reduce((a, l) => a + l.recorded, 0)
            return (
              <Row
                key={d.date}
                last={i === days.length - 1}
                left={d.date === sel ? <Check size={18} color={c.accent} /> : undefined}
                title={d.date === today.date ? 'Today' : fmtDateLong(d.date)}
                sub={money(s, total)}
                accessibilityLabel={`${d.date === today.date ? 'Today' : fmtDateLong(d.date)}, ${money(s, total)}`}
                onPress={() => setSel(d.date)}
                chevron={false}
                right={d.closed ? flagged ? <Status token="danger">Flagged</Status> : <Status token="success">Closed</Status> : <Status token="pop-butter">Open</Status>}
              />
            )
          })}
        </ListCard>
      </Section>

      {day.closed && <Banner body={`Closed by ${day.closedBy} on ${day.closedAt ? fmtDateTime(day.closedAt) : ''}. Bills from this day can no longer take payments.`} />}

      <Section title={isToday ? 'Today' : fmtDateLong(day.date)}>
        <T v="bodyS" c="ink-muted">Recorded is what the bills say. Arrived is what you counted or the bank settled.</T>
        {day.lines.map((l) => (
          <MethodCard key={`${day.date}-${l.method}`} date={day.date} l={l} locked={day.closed} />
        ))}
      </Section>

      <Card title="Bank deposits" sub="Cash taken to the bank from this day" action={!day.closed ? <Button size="sm" icon={(p) => <Plus {...p} />} label="Record deposit" onPress={() => setDeposit(true)} /> : undefined}>
        {day.deposits.length === 0 ? (
          <Empty icon={(p) => <Landmark {...p} />} title="No deposits recorded." body="Record each trip to the bank with its slip number." />
        ) : (
          day.deposits.map((d, i) => (
            <Row key={d.id} last={i === day.deposits.length - 1} title={d.bank} sub={`Slip ${d.ref} · ${d.by} · ${fmtDateTime(d.at)}`} right={<T v="numeric" c="success" tabular>{money(s, d.amount)}</T>} />
          ))
        )}
      </Card>

      <DepositSheet open={deposit} onClose={() => setDeposit(false)} date={day.date} />
    </Screen>
  )
}
