import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { Banknote, CheckCheck, Plus, Trash2 } from '@/components/icons'
import { CATS, dueStatus, dueText, daysFrom, deletePayable, fmtDate, money, paidOf, useStore, type DueStatus, type Payable, type PayableCategory } from '@resto/core'
import { space } from '@resto/tokens'
import { Button, Card, ConfirmSheet, Empty, IconButton, Pill, Screen, SearchInput, Segmented, Select, Status, T, toast } from '@/components'
import { Actions, Item, MiniStat, Split } from '@/views/admin/money/common'
import { AddPayable, PaySheet } from '@/views/admin/money/payable-sheets'
import { useChanged } from '@/lib/hooks'
import { shareCsv } from '@/views/admin/csv'

const ST: Record<DueStatus, [string, string]> = { open: ['Open', 'pop-sky'], partly_paid: ['Part paid', 'pop-butter'], overdue: ['Overdue', 'danger'], paid: ['Paid', 'success'] }

export default function Payables() {
  const s = useStore()
  const { new: isNew } = useLocalSearchParams<{ new?: string }>()
  const [view, setView] = useState<'due' | 'paid' | 'all'>('due')
  const [cat, setCat] = useState<'all' | PayableCategory>('all')
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [paying, setPaying] = useState<Payable | null>(null)
  const [removing, setRemoving] = useState<Payable | null>(null)
  const fresh = useChanged(isNew)
  if (fresh) {
    if (isNew === '1') setAdding(true)
  }

  const rows = useMemo(() => s.payables.map((p) => ({ p, paid: paidOf(p), st: dueStatus(p.amount, paidOf(p), p.dueAt) })), [s.payables])
  const left = (x: (typeof rows)[number]) => x.p.amount - x.paid
  const overdue = rows.filter((x) => x.st === 'overdue')
  const week = rows.filter((x) => x.st !== 'paid' && x.st !== 'overdue' && daysFrom(x.p.dueAt) <= 7)
  const later = rows.filter((x) => x.st !== 'paid' && x.st !== 'overdue' && daysFrom(x.p.dueAt) > 7)
  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)
  const paidMonth = s.payables.flatMap((p) => p.payments).filter((x) => new Date(x.at) >= monthStart).reduce((a, x) => a + x.amount, 0)

  const list = rows
    .filter((x) => (view === 'due' ? x.st !== 'paid' : view === 'paid' ? x.st === 'paid' : true))
    .filter((x) => cat === 'all' || x.p.category === cat)
    .filter((x) => !q || `${x.p.vendor} ${x.p.description}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.p.dueAt.localeCompare(b.p.dueAt))
  const sum = (l: typeof rows) => money(s, l.reduce((a, x) => a + left(x), 0))

  const exportCsv = () => shareCsv('payables.csv', [['Vendor', 'Category', 'Description', 'Due', 'Amount', 'Paid', 'Status'], ...rows.map((x) => [x.p.vendor, CATS[x.p.category], x.p.description, x.p.dueAt.slice(0, 10), x.p.amount / 100, x.paid / 100, ST[x.st][0]])])

  return (
    <Screen back="More" title="To pay" sub="Rent, salaries, suppliers and every other bill.">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
        <Button variant="primary" icon={(p) => <Plus {...p} />} label="Add a bill" onPress={() => setAdding(true)} />
        <Button variant="ghost" label="Export CSV" onPress={exportCsv} />
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3] }}>
        <View style={{ flexBasis: '47%', flexGrow: 1 }}><MiniStat label="Overdue" value={sum(overdue)} tone={overdue.length ? 'danger' : 'ink'} foot={`${overdue.length} bills past their due date`} /></View>
        <View style={{ flexBasis: '47%', flexGrow: 1 }}><MiniStat label="Due in 7 days" value={sum(week)} foot={`${week.length} bills`} /></View>
        <View style={{ flexBasis: '47%', flexGrow: 1 }}><MiniStat label="Due later" value={sum(later)} foot={`${later.length} bills`} /></View>
        <View style={{ flexBasis: '47%', flexGrow: 1 }}><MiniStat label="Paid this month" value={money(s, paidMonth)} tone="success" foot="Across every category" /></View>
      </View>

      <Segmented label="To pay" value={view} onChange={setView} block items={[{ value: 'due', label: 'To pay', count: rows.filter((x) => x.st !== 'paid').length }, { value: 'paid', label: 'Paid', count: rows.filter((x) => x.st === 'paid').length }, { value: 'all', label: 'All' }]} />
      <Select label="Category" value={cat} onChange={setCat} options={[{ value: 'all' as const, label: 'All categories' }, ...Object.entries(CATS).map(([k, v]) => ({ value: k as PayableCategory, label: v }))]} />
      <SearchInput value={q} onChange={setQ} placeholder="Search vendor or bill" />

      <Card>
        {list.length === 0 ? (
          <Empty icon={(p) => <CheckCheck {...p} />} title={view === 'due' ? 'Nothing left to pay.' : 'No bills match.'} body="Supplier bills arrive here when stock is received. Add rent, utilities and other expenses yourself." />
        ) : (
          list.map((x, i) => (
            <Item key={x.p.id} last={i === list.length - 1}>
              <Split
                left={
                  <>
                    <T v="bodySM">{x.p.vendor}</T>
                    <T v="caption" c="ink-muted">{x.p.description}</T>
                  </>
                }
                right={<Status token={ST[x.st][1]}>{ST[x.st][0]}</Status>}
              />
              <Split
                left={
                  <>
                    <Pill>{CATS[x.p.category]}</Pill>
                    <T v="bodyS" c={x.st === 'overdue' ? 'danger' : x.st === 'paid' ? 'success' : 'ink-muted'}>
                      {x.st === 'paid' ? `Paid ${fmtDate(x.p.payments[x.p.payments.length - 1]?.at ?? x.p.dueAt)}` : dueText(x.p.dueAt)}
                    </T>
                    <T v="caption" c="ink-muted">Due {fmtDate(x.p.dueAt)}</T>
                  </>
                }
                right={
                  <View style={{ alignItems: 'flex-end', gap: 2 }}>
                    <T v="numeric" tabular>{money(s, x.p.amount)}</T>
                    <T v="caption" c="ink-muted" tabular>Paid {money(s, x.paid)}</T>
                    {x.st !== 'paid' && <T v="bodySM" c={x.st === 'overdue' ? 'danger' : 'ink'} tabular>{money(s, left(x))} left</T>}
                  </View>
                }
              />
              <Actions>
                {x.st !== 'paid' && <Button size="sm" icon={(p) => <Banknote {...p} />} label="Pay" accessibilityLabel={`Pay ${x.p.vendor}`} onPress={() => setPaying(x.p)} />}
                {x.paid === 0 && <IconButton icon={(p) => <Trash2 {...p} />} label={`Remove ${x.p.vendor} bill`} onPress={() => setRemoving(x.p)} />}
              </Actions>
            </Item>
          ))
        )}
      </Card>

      <AddPayable open={adding} onClose={() => setAdding(false)} />
      <PaySheet p={paying} onClose={() => setPaying(null)} />
      <ConfirmSheet
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={`Remove the ${removing?.vendor ?? ''} bill?`}
        body={`${removing?.description ?? ''}, ${removing ? money(s, removing.amount) : ''}. Use this for bills entered by mistake.`}
        confirm="Remove bill"
        danger
        onConfirm={() => {
          if (removing) {
            deletePayable(removing.id)
            toast('Bill removed.')
          }
        }}
      />
    </Screen>
  )
}
