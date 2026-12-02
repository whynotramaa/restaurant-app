import { useState } from 'react'
import { View } from 'react-native'
import { CheckCheck, HandCoins, Mail, Plus, Users } from '@/components/icons'
import { newId } from '@resto/domain'
import { daysFrom, fmtDate, money, paidOf, remindCustomer, since, useStore, type CreditCustomer, type Receivable } from '@resto/core'
import { radius, space } from '@resto/tokens'
import { Avatar, Button, Card, Empty, Screen, Segmented, Status, T, toast } from '@/components'
import { useTheme } from '@/theme'
import { Actions, Item, MiniStat, Split } from '@/views/admin/money/common'
import { CollectSheet, CustomerSheet } from '@/views/admin/money/receivable-sheets'

const age = (r: Receivable) => -daysFrom(r.issuedAt)
const ageTone = (d: number) => (d >= 60 ? 'danger' : d >= 30 ? 'pop-butter' : 'pop-sky')

export default function Receivables() {
  const { c } = useTheme()
  const s = useStore()
  const [view, setView] = useState<'customers' | 'bills'>('customers')
  const [collecting, setCollecting] = useState<Receivable | null>(null)
  const [editing, setEditing] = useState<CreditCustomer | null>(null)
  const open = s.receivables.map((r) => ({ r, left: r.amount - paidOf(r) })).filter((x) => x.left > 0)
  const total = open.reduce((a, x) => a + x.left, 0)
  const old = open.filter((x) => age(x.r) >= 60).reduce((a, x) => a + x.left, 0)
  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)
  const collected = s.receivables.flatMap((r) => r.collections).filter((x) => new Date(x.at) >= monthStart).reduce((a, x) => a + x.amount, 0)
  const bills = [...open].sort((a, b) => age(b.r) - age(a.r))

  return (
    <Screen back="More" title="To collect" sub="Money owed on credit accounts.">
      <View style={{ flexDirection: 'row' }}>
        <Button variant="primary" icon={(p) => <Plus {...p} />} label="Add credit customer" onPress={() => setEditing({ id: newId(), name: '', contact: '', email: '', phone: '', limit: 5_000_000 })} />
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3] }}>
        <View style={{ flexBasis: '47%', flexGrow: 1 }}><MiniStat label="Owed to Puzzles" value={money(s, total)} foot={`${open.length} open bills`} /></View>
        <View style={{ flexBasis: '47%', flexGrow: 1 }}><MiniStat label="Over 60 days" value={money(s, old)} tone={old ? 'danger' : 'ink'} foot="Chase these first" /></View>
        <View style={{ flexBasis: '47%', flexGrow: 1 }}><MiniStat label="Collected this month" value={money(s, collected)} tone="success" /></View>
        <View style={{ flexBasis: '47%', flexGrow: 1 }}><MiniStat label="Credit customers" value={String(s.customers.length)} foot={`${new Set(open.map((x) => x.r.customerId)).size} owe money now`} /></View>
      </View>

      <Segmented label="View" value={view} onChange={setView} block items={[{ value: 'customers', label: 'By customer', count: s.customers.length }, { value: 'bills', label: 'By bill', count: open.length }]} />

      <Card>
        {view === 'customers' ? (
          s.customers.length === 0 ? (
            <Empty icon={(p) => <Users {...p} />} title="No credit customers yet." body="Add a customer here, then settle their bills with Credit account on the Bills page." />
          ) : (
            s.customers.map((cu, i) => {
              const mine = open.filter((x) => x.r.customerId === cu.id)
              const owed = mine.reduce((a, x) => a + x.left, 0)
              const oldest = Math.max(0, ...mine.map((x) => age(x.r)))
              const reminded = s.receivables.find((r) => r.customerId === cu.id && r.lastReminder)?.lastReminder
              return (
                <Item key={cu.id} last={i === s.customers.length - 1}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
                    <Avatar name={cu.name} />
                    <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
                      <T v="bodySM">{cu.name}</T>
                      <T v="caption" c="ink-muted" numberOfLines={2}>{cu.contact} · {cu.email}</T>
                    </View>
                    {mine.length ? <Status token={ageTone(oldest)}>{`${oldest} days`}</Status> : null}
                  </View>
                  <Split
                    left={
                      <>
                        <View style={{ height: 6, borderRadius: radius.pill, backgroundColor: c['surface-3'], overflow: 'hidden' }}>
                          <View style={{ height: 6, width: `${Math.min(100, (owed / cu.limit) * 100)}%`, backgroundColor: owed > cu.limit ? c.danger : c.accent }} />
                        </View>
                        <T v="caption" c="ink-muted" tabular>{mine.length} open bills · of {money(s, cu.limit)} credit</T>
                      </>
                    }
                    right={<T v="numeric" c={oldest >= 60 ? 'danger' : 'ink'} tabular>{money(s, owed)}</T>}
                  />
                  {reminded ? <T v="caption" c="ink-muted">Last sent {since(reminded)}</T> : null}
                  <Actions>
                    <Button size="sm" icon={(p) => <Mail {...p} />} label="Send statement" disabled={!owed} accessibilityLabel={`Send statement to ${cu.name}`} onPress={() => { remindCustomer(cu.id); toast(`Statement emailed to ${cu.email}.`) }} />
                    <Button size="sm" variant="ghost" label="Edit" accessibilityLabel={`Edit ${cu.name}`} onPress={() => setEditing(cu)} />
                  </Actions>
                </Item>
              )
            })
          )
        ) : bills.length === 0 ? (
          <Empty icon={(p) => <CheckCheck {...p} />} title="Nobody owes anything." body="Pay a bill with Credit account on the Bills page to start a tab for a customer." />
        ) : (
          bills.map(({ r, left }, i) => (
            <Item key={r.id} last={i === bills.length - 1}>
              <Split
                left={
                  <>
                    <T v="bodySM">#{r.billNo} · {s.customers.find((x) => x.id === r.customerId)?.name}</T>
                    <T v="caption" c="ink-muted">Issued {fmtDate(r.issuedAt)} · {money(s, r.amount)} billed</T>
                  </>
                }
                right={<Status token={ageTone(age(r))}>{`${age(r)} days`}</Status>}
              />
              <Split left={<T v="numeric" c={age(r) >= 60 ? 'danger' : 'ink'} tabular>{money(s, left)} left</T>} right={<Button size="sm" icon={(p) => <HandCoins {...p} />} label="Collect" accessibilityLabel={`Collect bill ${r.billNo}`} onPress={() => setCollecting(r)} />} />
            </Item>
          ))
        )}
      </Card>

      <CollectSheet r={collecting} onClose={() => setCollecting(null)} />
      <CustomerSheet c={editing} onClose={() => setEditing(null)} />
    </Screen>
  )
}
