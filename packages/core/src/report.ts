import { CATS } from './words'
import { dueStatus, isToday, lowStock, paidOf, tabTotals } from './store'
import { daysFrom, fmtDate, fmtWeekday } from './format'
import type { DaySummary, State } from './types'

export const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const pctChange = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0)
export const HEAT_DAYS = [1, 2, 3, 4, 5, 6, 0]
export const PAY_METHODS = ['qr', 'cash', 'card', 'credit'] as const
export const FLOOR_ORDER = ['bill_requested', 'paid', 'ordered', 'served', 'seated', 'reserved', 'cleaning', 'free']
export const greeting = (h = new Date().getHours()) => (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening')

function sum(days: DaySummary[]) {
  const t = { sales: 0, bills: 0, covers: 0, discounts: 0, voids: 0, byMethod: { cash: 0, card: 0, qr: 0, credit: 0 }, byChannel: { dine_in: 0, takeaway: 0, counter: 0, phone: 0 }, items: {} as Record<string, number> }
  for (const d of days) {
    t.sales += d.sales
    t.bills += d.bills
    t.covers += d.covers
    t.discounts += d.discounts
    t.voids += d.voids
    for (const k of Object.keys(d.byMethod) as (keyof typeof t.byMethod)[]) t.byMethod[k] += d.byMethod[k]
    for (const k of Object.keys(d.byChannel) as (keyof typeof t.byChannel)[]) t.byChannel[k] += d.byChannel[k]
    for (const [k, v] of Object.entries(d.items)) t.items[k] = (t.items[k] ?? 0) + v
  }
  return t
}

const avg = (days: DaySummary[], of: (d: DaySummary) => number) => (days.length ? Math.round(days.reduce((t, d) => t + of(d), 0) / days.length) : 0)

export function salesReport(s: Pick<State, 'history' | 'menu' | 'categories' | 'settings' | 'payables'>, n: number) {
  const cur = s.history.slice(-n)
  const prev = s.history.slice(-2 * n, -n)
  const a = sum(cur)
  const b = sum(prev)
  const from = cur[0]?.date
  const to = cur[cur.length - 1]?.date
  const menu = new Map(s.menu.map((m) => [m.id, m]))

  const items = Object.entries(a.items)
    .flatMap(([id, q]) => {
      const it = menu.get(id)
      return it ? [{ it, q, sales: q * it.price, margin: q * (it.price - it.cost) }] : []
    })
    .sort((x, y) => y.sales - x.sales)
  const foodCost = items.reduce((t, x) => t + x.q * x.it.cost, 0)
  const byCat = s.categories
    .map((c) => ({ label: c.name, value: items.reduce((t, x) => (x.it.categoryId === c.id ? t + x.sales : t), 0) }))
    .filter((x) => x.value > 0)
    .sort((x, y) => y.value - x.value)

  const onDay = (dow: number) => cur.filter((d) => new Date(d.date).getDay() === dow)
  const weekday = WEEKDAYS_SHORT.map((label, i) => ({ label, value: avg(onDay(i), (d) => d.sales) }))
  const oh = Number(s.settings.opensAt.split(':')[0])
  const ch = Number(s.settings.closesAt.split(':')[0])
  const openHours = Array.from({ length: Math.max(ch - oh + 1, 1) }, (_, k) => oh + k)
  const heatDays = HEAT_DAYS
  const heat = heatDays.map((dow) => {
    const days = onDay(dow)
    return openHours.map((h) => avg(days, (d) => d.hours?.[h] ?? 0))
  })

  const fromT = from ? new Date(from).getTime() : 0
  const inSpan = s.payables.filter((p) => new Date(p.issuedAt).getTime() >= fromT)
  const purchases = inSpan.filter((p) => p.category === 'supplier').reduce((t, p) => t + p.amount, 0)
  const expenses = inSpan.filter((p) => p.category !== 'supplier')
  const expTotal = expenses.reduce((t, p) => t + p.amount, 0)
  const byExp = Object.entries(CATS)
    .map(([k, label]) => ({ label, value: expenses.filter((p) => p.category === k).reduce((t, p) => t + p.amount, 0) }))
    .filter((x) => x.value)

  return { cur, prev, a, b, from, to, items, foodCost, byCat, weekday, openHours, heatDays, heat, purchases, expenses, expTotal, byExp, profit: a.sales - purchases - expTotal }
}

export function todaySales(s: State) {
  const paid = s.tabs.filter((t) => t.kind === 'bill' && t.status === 'paid' && t.closedAt && isToday(t.closedAt))
  const byMethod = { cash: 0, card: 0, qr: 0, credit: 0 }
  const hours = Array<number>(24).fill(0)
  const items: Record<string, number> = {}
  let sales = 0
  let covers = 0
  let discounts = 0
  let voids = 0
  for (const t of paid) {
    const totals = tabTotals(s, t)
    sales += totals.total
    discounts += totals.discount
    covers += t.channel === 'dine_in' ? t.guests : 1
    hours[new Date(t.closedAt!).getHours()]! += totals.total
    for (const p of t.payments) byMethod[p.method] += p.amount
    for (const l of t.lines) {
      if (l.state === 'voided') voids += 1
      else items[l.itemId] = (items[l.itemId] ?? 0) + l.qty
    }
  }
  return { paid, sales, covers, discounts, voids, byMethod, hours, items }
}

const LIVE = ['seated', 'ordered', 'served', 'bill_requested']

export function dashboard(s: State, now: number) {
  const t = todaySales(s)
  const lastWeek = s.history[s.history.length - 7]
  const [oh = 0, om = 0] = s.settings.opensAt.split(':').map(Number)
  const ch = Number(s.settings.closesAt.split(':')[0])
  const openHours = Array.from({ length: Math.max(ch - oh + 1, 1) }, (_, k) => oh + k)
  const open = new Date(now)
  open.setHours(oh, om, 0, 0)
  const fraction = Math.min(1, Math.max(0.05, (now - open.getTime()) / ((ch - oh + 0.5) * 3_600_000)))

  const last30 = s.history.slice(-29)
  const prev30 = s.history.slice(-59, -29)
  const chart = [...last30.map((d) => d.sales), t.sales]
  const prevChart = [...prev30.map((d) => d.sales), prev30[prev30.length - 1]?.sales ?? 0]

  const weeks = s.history.slice(-28)
  const heat = HEAT_DAYS.map((dow) => {
    const days = weeks.filter((d) => new Date(d.date).getDay() === dow)
    return openHours.map((h) => avg(days, (d) => d.hours?.[h] ?? 0))
  })
  let peak = { r: 0, c: 0, v: -1 }
  heat.forEach((row, r) => row.forEach((v, c) => v > peak.v && (peak = { r, c, v })))
  const openTotal = heat.flat()

  const dueSoon = s.payables
    .map((p) => ({ p, paid: paidOf(p), st: dueStatus(p.amount, paidOf(p), p.dueAt) }))
    .filter((x) => x.st !== 'paid' && daysFrom(x.p.dueAt) <= 7)
    .sort((a, b) => a.p.dueAt.localeCompare(b.p.dueAt))
  const recv = s.receivables.map((r) => ({ left: r.amount - paidOf(r), age: -daysFrom(r.issuedAt) })).filter((x) => x.left > 0)
  const aged = (lo: number, hi: number) => recv.filter((x) => x.age >= lo && x.age < hi).reduce((a, x) => a + x.left, 0)
  const aging = [aged(-Infinity, 30), aged(30, 60), aged(60, Infinity)] as const

  const weekItems: Record<string, number> = { ...t.items }
  for (const d of s.history.slice(-6)) for (const [k, v] of Object.entries(d.items)) weekItems[k] = (weekItems[k] ?? 0) + v
  const menu = new Map(s.menu.map((m) => [m.id, m]))

  return {
    t,
    lastWeek,
    lastDay: lastWeek ? fmtWeekday(lastWeek.date) : 'week',
    openHours,
    open,
    pace: now < open.getTime() ? 1 : fraction,
    avgBill: t.paid.length ? Math.round(t.sales / t.paid.length) : 0,
    lastAvg: lastWeek ? Math.round(lastWeek.sales / Math.max(lastWeek.bills, 1)) : 0,
    chart,
    prevChart,
    labels: [...last30.map((d) => fmtDate(d.date)), 'Today'],
    sum30: chart.reduce((a, b) => a + b, 0),
    sumPrev: prevChart.reduce((a, b) => a + b, 0),
    weeks,
    heat,
    peak: { r: peak.r, c: peak.c },
    avgHour: openTotal.length ? Math.round(openTotal.reduce((a, b) => a + b, 0) / openTotal.length) : 0,
    nowH: new Date(now).getHours(),
    live: s.tables.filter((x) => LIVE.includes(x.state)),
    guestsIn: s.tables.filter((x) => LIVE.includes(x.state)).reduce((a, x) => a + (x.guests ?? 0), 0),
    floor: [...s.tables].sort((a, b) => FLOOR_ORDER.indexOf(a.state) - FLOOR_ORDER.indexOf(b.state)),
    floorCounts: FLOOR_ORDER.map((st) => ({ st, n: s.tables.filter((x) => x.state === st).length })).filter((x) => x.n),
    pending: s.approvals.filter((a) => a.status === 'pending'),
    attention: s.tables
      .filter((x) => x.request || x.state === 'bill_requested' || (x.seatedAt && ['seated', 'ordered', 'served'].includes(x.state) && now - new Date(x.seatedAt).getTime() > 75 * 60_000))
      .sort((a, b) => (b.request ? 1 : 0) - (a.request ? 1 : 0)),
    shift: s.shifts.find((x) => !x.closedAt),
    dueSoon,
    dueTotal: dueSoon.reduce((a, x) => a + x.p.amount - x.paid, 0),
    overdue: dueSoon.filter((x) => x.st === 'overdue').reduce((a, x) => a + x.p.amount - x.paid, 0),
    aging,
    recvTotal: aging[0] + aging[1] + aging[2],
    low: lowStock(s).sort((a, b) => a.onHand / a.min - b.onHand / b.min),
    top: Object.entries(weekItems)
      .flatMap(([id, q]) => {
        const item = menu.get(id)
        return item ? [{ item, q }] : []
      })
      .sort((a, b) => b.q * b.item.price - a.q * a.item.price)
      .slice(0, 6),
  }
}
