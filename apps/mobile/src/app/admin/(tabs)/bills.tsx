import { useMemo, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { router, type Href } from 'expo-router'
import { channelLabel, fmtTime, isToday, tabTotals, useStore } from '@resto/core'
import { AdminActions } from '@/components/admin'
import { Card, Chip, Empty, ListCard, Row, Screen, SearchInput, Status, T } from '@/components'
import { useLayout } from '@/lib/hooks'
import { useMoney } from '@/lib/money'
import { STATUS } from '@/views/admin/bills/shared'

const VIEWS = [
  { value: 'open', label: 'Open' },
  { value: 'paid', label: 'Paid today' },
  { value: 'credit', label: 'Credit notes' },
] as const

export default function Bills() {
  const s = useStore()
  const { gutter } = useLayout()
  const { m } = useMoney()
  const [view, setView] = useState<'open' | 'paid' | 'credit'>('open')
  const [q, setQ] = useState('')
  const lists = useMemo(
    () => ({
      open: s.tabs.filter((t) => t.kind === 'bill' && !['paid', 'voided'].includes(t.status) && t.lines.length > 0),
      paid: s.tabs.filter((t) => t.kind === 'bill' && t.status === 'paid' && t.closedAt && isToday(t.closedAt)),
      credit: s.tabs.filter((t) => t.kind === 'credit_note'),
    }),
    [s.tabs],
  )
  const k = q.toLowerCase()
  const list = lists[view]
    .filter((t) => !k || String(t.billNo ?? '').includes(k) || String(t.no).includes(k) || (t.tableLabel ?? '').toLowerCase().includes(k) || (t.name ?? '').toLowerCase().includes(k))
    .sort((a, b) => (b.closedAt ?? b.openedAt).localeCompare(a.closedAt ?? a.openedAt))
  const paidSum = lists.paid.reduce((a, t) => a + tabTotals(s, t).total, 0)
  const at = VIEWS.findIndex((x) => x.value === view)
  const move = (d: number) => {
    const n = VIEWS[at + d]
    if (n) setView(n.value)
  }
  return (
    <Screen title="Bills" actions={<AdminActions />} swipe={{ prev: () => move(-1), next: () => move(1) }}>
      <SearchInput value={q} onChange={setQ} placeholder="Bill number, table or name" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -gutter, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: gutter }}>
        {VIEWS.map((v) => (
          <Chip key={v.value} radio label={v.label} count={lists[v.value].length} selected={view === v.value} onPress={() => setView(v.value)} />
        ))}
      </ScrollView>
      {view === 'paid' && lists.paid.length > 0 ? <T v="caption" c="ink-muted">{`${m(paidSum)} taken today. A paid bill never changes; corrections become credit notes.`}</T> : null}
      {list.length === 0 ? (
        <Card>
          <Empty art="ticket" title={view === 'open' ? 'No open bills.' : view === 'paid' ? 'No bills paid yet today.' : 'No credit notes.'} body={view === 'credit' ? 'Refunds on paid bills become credit notes once the owner approves them.' : 'Bills appear as soon as a table or counter order has items.'} />
        </Card>
      ) : (
        <ListCard>
          {list.map((t, i) => {
            const tot = tabTotals(s, t)
            const [word, token] = STATUS[t.status]!
            const who = t.tableLabel ? `Table ${t.tableLabel}` : t.name
            return (
              <Row
                key={t.id}
                last={i === list.length - 1}
                minHeight={72}
                title={`${t.billNo ? `#${t.billNo}` : `Order #${t.no}`}${who ? ` · ${who}` : ''}`}
                sub={`${channelLabel(t.channel)} · ${fmtTime(t.closedAt ?? t.openedAt)}`}
                meta={<View style={{ marginTop: 4 }}><Status token={t.kind === 'credit_note' ? 'pop-sky' : token} size="sm">{t.kind === 'credit_note' ? 'Credit note' : word}</Status></View>}
                right={
                  <View style={{ alignItems: 'flex-end', gap: 2 }}>
                    <T v="numeric" tabular>{m(tot.total)}</T>
                    {t.kind === 'bill' && t.status !== 'paid' ? (
                      <T v="caption" tabular c={tot.due > 0 ? 'danger' : 'ink-muted'}>{tot.paid > 0 ? `Paid ${m(tot.paid)} · ` : ''}Due {m(tot.due)}</T>
                    ) : t.kind === 'bill' ? (
                      <T v="caption" c="success">Paid</T>
                    ) : null}
                  </View>
                }
                onPress={() => router.push(`/admin/bill/${t.id}` as Href)}
                accessibilityLabel={`Open ${t.billNo ? `bill ${t.billNo}` : `order ${t.no}`}`}
              />
            )
          })}
        </ListCard>
      )}
    </Screen>
  )
}
