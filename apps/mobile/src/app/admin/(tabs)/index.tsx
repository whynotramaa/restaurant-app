import type { ReactNode } from 'react'
import { View } from 'react-native'
import { router, type Href } from 'expo-router'
import { useStore, tabTotals, me, isOwner, expectedCash, methodLabel, stateWord, stateToken, payTone, todayClearance, fmtDateLong, fmtTime, mins, dueText, since, daysFrom, hourLabel, dashboard, pctChange, PAY_METHODS } from '@resto/core'
import { Armchair, Banknote, BanknoteArrowUp, BellRing, ChartColumn, Clock, Coins, Droplets, Flame, HandCoins, HandPlatter, PackageMinus, Receipt, ShieldCheck, Users, Wallet } from '@/components/icons'
import { ActionTag, AreaChart, Banner, IconDisc, Bars, Button, Card, Delta, Empty, HBars, ListCard, Mix, Row, Screen, Sparkline, Stat, Status, T, useTone } from '@/components'
import { AdminActions, IconTile, QuickFab } from '@/components/admin'
import { useTheme } from '@/theme'
import { useLayout, useNow } from '@/lib/hooks'
import { useCountUp, useMoney } from '@/lib/money'
import { EndOfDay } from '@/views/admin/dashboard/eod'

const go = (href: string) => router.push(href as Href)

function More({ label, href }: { label: string; href: string }) {
  return <Button label={label} variant="ghost" size="sm" onPress={() => go(href)} />
}

function Disc({ tone, children }: { tone?: string; children: ReactNode }) {
  const { c } = useTheme()
  const col = tone ? ((c as Record<string, unknown>)[tone] as string) : c['surface-2']
  return <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: col, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
}

function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  return <>{format(useCountUp(value))}</>
}

function Pair({ children }: { children: ReactNode[] }) {
  return <View style={{ flexDirection: 'row', gap: 12 }}>{children}</View>
}

export default function Dashboard() {
  const now = useNow()
  const s = useStore()
  const { c } = useTheme()
  const toneOf = useTone()
  const { m } = useMoney()
  const { cardPadding } = useLayout()
  const person = me(s)!
  const owner = isOwner(s)
  const d = dashboard(s, now)
  const { t, lastWeek, lastDay, openHours, avgBill, lastAvg, chart, prevChart, labels, sum30, sumPrev, nowH, live, guestsIn, pending, attention, shift, dueSoon, dueTotal, overdue, recvTotal, low, top } = d
  const pace = (v: number) => v * d.pace
  const buckets = [
    { label: 'Under 30 days', value: d.aging[0], color: c['pop-mint'] },
    { label: '30 to 60 days', value: d.aging[1], color: c['pop-butter'] },
    { label: 'Over 60 days', value: d.aging[2], color: c.danger },
  ]

  const clearance = todayClearance(s)
  const lastSales = lastWeek?.sales
  const cash = t.paid.flatMap((x) => x.payments).filter((p) => p.method === 'cash').length

  return (
    <Screen eyebrow={fmtDateLong(new Date())} title="Today" actions={<AdminActions />} fab={<QuickFab />}>
      <ListCard>
        <Row
          left={<IconTile icon={Armchair} tone="pop-sky" size={40} />}
          title={<T v="bodySM">{`${live.length} ${live.length === 1 ? 'table' : 'tables'} in · ${guestsIn} ${guestsIn === 1 ? 'guest' : 'guests'}`}</T>}
          sub={`${s.tables.length - live.length} free${attention.length ? ` · ${attention.length} need you` : ''}`}
          last
          onPress={() => go('/admin/floor')}
          accessibilityLabel={`${live.length} tables in with ${guestsIn} guests. Open floor`}
        />
      </ListCard>
      {pending.length > 0 && (
        <Banner
          tone="accent"
          body={`${owner ? `${pending.length} request${pending.length > 1 ? 's wait' : ' waits'} for your approval: ` : `${pending.length} request${pending.length > 1 ? 's are' : ' is'} with the owner: `}${pending.map((p) => p.title).join(' · ')}`}
          action={<Button label={owner ? 'Review' : 'See requests'} size="sm" onPress={() => go('/admin/approvals')} />}
        />
      )}

      <Card padded={false} tone="accent">
        <View style={{ padding: cardPadding, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <IconDisc icon={Banknote} token="accent" size={34} />
            <T v="statLabel" c="ink-muted">Sales today</T>
          </View>
          <T v="displayL" numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={`Sales today ${m(t.sales)}`}><CountUp value={t.sales} format={m} /></T>
          <View style={{ gap: 6 }}>
            {lastWeek ? <Delta value={pctChange(t.sales, pace(lastWeek.sales))} vs={`vs last ${lastDay} at this hour`} /> : null}
            <Delta value={pctChange(sum30, sumPrev)} vs="vs the 30 days before" />
          </View>
        </View>
        <Sparkline data={chart} prev={prevChart} height={96} />
      </Card>

      <Pair>
        <Stat label="Bills" glyph={Receipt} hue="pop-butter" value={String(t.paid.length)} delta={lastWeek ? pctChange(t.paid.length, pace(lastWeek.bills)) : undefined} foot={`${s.tabs.filter((x) => x.status !== 'paid' && x.status !== 'voided').length} still open`} />
        <Stat label="Guests" glyph={Users} hue="pop-sky" value={String(t.covers)} delta={lastWeek ? pctChange(t.covers, pace(lastWeek.covers)) : undefined} foot={`${guestsIn} guests seated now`} />
      </Pair>
      <Pair>
        <Stat label="Average bill" glyph={Wallet} hue="pop-rose" value={m(avgBill)} delta={lastAvg ? pctChange(avgBill, lastAvg) : undefined} foot={`vs ${m(lastAvg)} last ${lastDay}`} />
        <Stat label="Tables in use" glyph={Armchair} hue="pop-mint" value={`${live.length}/${s.tables.length}`} foot={`${s.tables.length - live.length} free now`} />
      </Pair>

      {clearance.closed && <EndOfDay s={s} t={t} lastSales={lastSales} />}

      <Card title="How guests paid" sub="Today's paid bills" icon={Coins} tone="pop-mint">
        <Mix data={PAY_METHODS.map((k) => ({ label: methodLabel(k), value: t.byMethod[k], color: toneOf(payTone[k]) }))} format={m} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 16, borderTopWidth: 1, borderTopColor: c.line }}>
          <T v="bodyS" c="ink-muted">{owner ? 'Cash in drawer' : 'Cash payments'}</T>
          <T v="bodySM" tabular>{owner ? m(expectedCash(s)) : String(cash)}</T>
        </View>
        <T v="caption" c="ink-muted">{shift ? `Shift open since ${fmtTime(shift.openedAt)}` : 'No cash shift open'}</T>
      </Card>

      <Card title="Sales, last 30 days" sub={m(sum30)} icon={ChartColumn} tone="pop-sky">
        <AreaChart data={chart} prev={prevChart} labels={labels} height={240} format={m} label="Daily sales for the last 30 days, with the 30 days before as a dashed line" curLabel="Sales" prevLabel="30 days before" />
        <View style={{ gap: 4 }}>
          <Delta value={pctChange(sum30, sumPrev)} vs="vs the 30 days before" />
        </View>
      </Card>

      <Card title="Needs you on the floor" sub="Guest calls, bills asked, tables over 75 minutes" icon={BellRing} tone="pop-rose" action={<More label="Floor" href="/admin/floor" />}>
        {attention.length === 0 ? (
          <Empty art="bell" title="The floor is calm." body="Requests from guest phones and bill calls show up here the moment they arrive." />
        ) : (
          <View>
            {attention.slice(0, 5).map((x, i, a) => {
              const tab = s.tabs.find((z) => z.id === x.tabId)
              const req = x.request
              const Ic = req?.kind === 'water' ? Droplets : req?.kind === 'waiter' ? HandPlatter : req ? Receipt : BellRing
              return (
                <Row
                  key={x.id}
                  last={i === a.length - 1}
                  left={<Disc tone={req ? 'pop-sky' : x.state === 'bill_requested' ? 'accent-soft' : undefined}><Ic size={18} color={req ? c['on-pop'] : c.ink} /></Disc>}
                  title={`Table ${x.label}${req ? ` asks for ${req.kind === 'water' ? 'water' : req.kind === 'waiter' ? 'a waiter' : 'the bill'}` : x.state === 'bill_requested' ? ' asked for the bill' : ' is running long'}`}
                  sub={`${x.guests} guests · seated ${x.seatedAt ? mins(x.seatedAt) : ''} · ${x.server}${req ? ` · ${since(req.at)}` : ''}`}
                  right={
                    <View style={{ alignItems: 'flex-end', gap: 6 }}>
                      {tab ? <T v="bodySM" tabular>{m(tabTotals(s, tab).total)}</T> : null}
                      <Status token={stateToken[x.state]} live>{stateWord[x.state]!}</Status>
                    </View>
                  }
                />
              )
            })}
          </View>
        )}
      </Card>

      <Card title="Today by hour" sub={`Bars are today. Shadows are last ${lastDay}.`} icon={Clock} tone="pop-butter">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <View style={{ gap: 2 }}>
            <T v="bodySM" tabular>{m(Math.max(...openHours.map((h) => t.hours[h]!)))}</T>
            <T v="caption" c="ink-muted">Best hour today so far</T>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Clock size={16} color={c['ink-muted']} />
            <T v="caption" c="ink-muted">{`Open ${s.settings.opensAt} to ${s.settings.closesAt}`}</T>
          </View>
        </View>
        <Bars
          height={232}
          data={openHours.map((h) => ({ label: hourLabel(h), tip: `${hourLabel(h)} to ${hourLabel(h + 1)}`, value: t.hours[h]!, compare: lastWeek?.hours?.[h] ?? 0 }))}
          highlight={openHours.indexOf(nowH) >= 0 ? openHours.indexOf(nowH) : undefined}
          format={m}
          curLabel="Today"
          compareLabel={`Last ${lastDay}`}
          label={`Sales by hour today against last ${lastDay}`}
        />
      </Card>

      <Card title="To pay this week" sub={`${m(dueTotal)} across ${dueSoon.length} bills${overdue ? `, ${m(overdue)} late` : ''}`} icon={BanknoteArrowUp} tone="pop-rose" action={<More label="All" href="/admin/payables" />}>
        {dueSoon.length === 0 ? (
          <Empty title="Nothing due this week." body="Rent, utilities and supplier bills due in the next 7 days appear here." />
        ) : (
          <View>
            {dueSoon.slice(0, 5).map(({ p, paid, st }, i, a) => (
              <Row
                key={p.id}
                last={i === a.length - 1}
                left={<View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: st === 'overdue' ? c.danger : daysFrom(p.dueAt) <= 2 ? c['pop-butter'] : c['surface-3'] }} />}
                title={p.vendor}
                sub={<T v="caption" c={st === 'overdue' ? 'danger' : 'ink-muted'}>{dueText(p.dueAt)}</T>}
                right={<T v="bodySM" tabular>{m(p.amount - paid)}</T>}
              />
            ))}
          </View>
        )}
      </Card>

      <Card title="To collect" sub="Owed by credit customers, by age" icon={HandCoins} tone="pop-mint" action={<More label="All" href="/admin/receivables" />}>
        <T v="statValue" tabular>{m(recvTotal)}</T>
        <Mix data={buckets} format={m} />
      </Card>

      <Card title="Running low" sub={`${low.length} items to order`} icon={PackageMinus} tone="pop-butter" action={<More label="Stock" href="/admin/stock" />}>
        {low.length === 0 ? (
          <Empty title="Stock is healthy." body="Items fall into this list when they drop below their minimum level." />
        ) : (
          <View style={{ gap: 18 }}>
            {low.slice(0, 5).map((i) => (
              <View key={i.id} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                  <T v="bodyS" numberOfLines={1} style={{ flex: 1 }}>{i.name}</T>
                  <T v="bodyS" tabular>
                    <T v="bodySM" c="danger" tabular>{String(i.onHand)}</T>
                    <T v="bodyS" c="ink-muted" tabular>{` of ${i.min} ${i.unit}`}</T>
                  </T>
                </View>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: c['surface-3'], overflow: 'hidden' }}>
                  <View style={{ height: 6, width: `${Math.min(100, (i.onHand / Math.max(i.min, 0.01)) * 100)}%`, backgroundColor: c.danger }} />
                </View>
              </View>
            ))}
          </View>
        )}
      </Card>

      <Card title="Top sellers" sub="Last 7 days, by sales" icon={Flame} tone="accent" action={<More label="Reports" href="/admin/reports" />}>
        <HBars data={top.map((x) => ({ label: x.item.name, value: x.q * x.item.price, sub: `${x.q} sold` }))} format={m} chunks={24} />
      </Card>

      <Card title="Recent activity" sub={owner ? 'Changes to bills and money, as they happen' : 'Your own actions'} icon={ShieldCheck} tone="pop-sky" action={<More label="All" href="/admin/audit" />}>
        <View>
          {s.events
            .filter((e) => owner || e.actor === person.name)
            .slice(0, 6)
            .map((e, i, a) => (
              <Row
                key={e.id}
                last={i === a.length - 1}
                left={<ActionTag action={e.action} />}
                title={`${e.target}${e.detail ? ` · ${e.detail}` : ''}`}
                sub={`${e.actor}${e.reason ? ` · “${e.reason}”` : ''}`}
                right={<T v="caption" c="ink-muted" tabular>{since(e.at)}</T>}
              />
            ))}
        </View>
      </Card>
    </Screen>
  )
}
