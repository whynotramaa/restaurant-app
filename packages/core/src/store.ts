import { useSyncExternalStore } from 'react'
import { produce, setAutoFreeze } from 'immer'
import { computeBill, formatMoney, newId, applyBps } from '@resto/domain'
import { seed, STATE_VERSION, dayKey } from './seed'
import { creditUser, grantBirthdays, offerDiscount, reverseUser } from './diner'
import { fmtDateLong, fmtTime } from './format'
import type { WaitParty, AuditEvent, Channel, ClearMethod, Discount, DiningTable, Line, MenuItem, Notice, OutPayment, Payable, Person, PayMethod, POLine, Role, State, Tab, Category, ModGroup, StockItem, Supplier, CreditCustomer, Booking, Area, Settings, KitchenAlert } from './types'

export type Storage = { getItem: (key: string) => string | null | undefined; setItem: (key: string, value: string) => void }
export type StoreConfig = { storage: Storage; device: string; api?: string }

const KEY = 'puzzles-admin-demo'
let config: StoreConfig | null = typeof localStorage !== 'undefined' ? { storage: localStorage, device: 'Web · this browser' } : null
let state: State | null = null
const listeners = new Set<() => void>()

setAutoFreeze(false)

export function configureStore(c: StoreConfig) {
  flushStore()
  config = c
  api = c.api
  state = null
}

function load(): State {
  if (state) return state
  try {
    const raw = config?.storage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as State
      if (parsed.version === STATE_VERSION && parsed.seededOn === dayKey(new Date())) {
        state = parsed
        grantBirthdays(state)
        return state
      }
      const fresh = seed()
      fresh.session = parsed.session
      fresh.apiToken = parsed.apiToken
      if (parsed.loyalty) fresh.loyalty = { ...fresh.loyalty, ...parsed.loyalty }
      if (parsed.campaigns) fresh.campaigns = parsed.campaigns
      if (parsed.users) {
        fresh.users = parsed.users
        fresh.userSession = parsed.userSession
        fresh.bookings.push(...(parsed.bookings ?? []).filter((b) => b.userId && b.status !== 'cancelled' && new Date(b.at).getTime() > Date.now()))
      }
      state = fresh
      grantBirthdays(state)
      return state
    }
  } catch {}
  state = seed()
  grantBirthdays(state)
  return state
}

let pending: ReturnType<typeof setTimeout> | undefined
export function flushStore() {
  if (!pending) return
  clearTimeout(pending)
  pending = undefined
  try {
    config?.storage.setItem(KEY, JSON.stringify(state))
  } catch {}
}
const save = () => {
  pending ??= setTimeout(flushStore, 400)
}
if (typeof document !== 'undefined') {
  addEventListener('pagehide', flushStore)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flushStore())
}

export const getState = () => load()

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function useStore(): State
export function useStore<T>(pick: (s: State) => T): T
export function useStore<T>(pick?: (s: State) => T): State | T {
  const get: () => State | T = pick ? () => pick(load()) : load
  return useSyncExternalStore<State | T>(subscribe, get, get)
}

export function act(fn: (s: State) => void) {
  const prev = load()
  const next = produce(prev, (d) => {
    fn(d)
  })
  if (next === prev) return
  state = next
  save()
  listeners.forEach((l) => l())
}

export function resetDemo() {
  const session = load().session
  state = seed()
  state.session = session
  save()
  listeners.forEach((l) => l())
}

export const me = (s: State): Person | undefined => s.people.find((p) => p.id === s.session?.personId)
export const isOwner = (s: State) => !!me(s)?.roles.includes('master_admin')
const nowIso = () => new Date().toISOString()

function actor(s: State) {
  const p = me(s)
  const role: Role = p?.roles.includes('master_admin') ? 'master_admin' : p?.roles.includes('admin') ? 'admin' : (p?.roles[0] ?? 'admin')
  return { name: p?.name ?? 'System', role, first: p?.name.split(' ')[0] ?? 'System' }
}

function log(s: State, action: string, target: string, detail?: string, reason?: string) {
  const a = actor(s)
  const ev: AuditEvent = { id: newId(), at: nowIso(), actor: a.name, role: a.role, action, target, detail, reason, device: config?.device ?? 'Unknown device' }
  s.events.unshift(ev)
}

function notify(s: State, n: Omit<Notice, 'id' | 'at' | 'read'>) {
  s.notices.unshift({ ...n, id: newId(), at: nowIso(), read: false })
}

export const symbolFor = (s: Pick<State, 'settings'>) => (s.settings.currency === 'INR' ? '₹' : 'रू')
export const money = (s: Pick<State, 'settings'>, paisa: number, decimals = false) => formatMoney(paisa, { symbol: symbolFor(s), decimals })

export function tabTotals(s: Pick<State, 'settings'>, tab: Tab) {
  const live = tab.lines.filter((l) => l.state !== 'voided')
  const discount = tab.discount ? (tab.discount.kind === 'percent' ? { kind: 'percent' as const, bps: tab.discount.bps } : { kind: 'flat' as const, amount: tab.discount.amount }) : undefined
  const scBps = tab.channel === 'dine_in' ? s.settings.serviceChargeBps : 0
  const t = computeBill(live.map((l) => ({ unitPrice: l.price, qty: l.qty })), { serviceChargeBps: scBps, taxBps: s.settings.taxBps, taxOnServiceCharge: false, roundTo: s.settings.roundTo }, discount)
  const paid = tab.payments.reduce((a, p) => a + p.amount, 0)
  const total = tab.kind === 'credit_note' ? -t.total : t.total
  return { ...t, total, paid, due: Math.max(total - paid, 0), items: live.reduce((a, l) => a + l.qty, 0) }
}

export const paidOf = (p: { payments?: OutPayment[]; collections?: OutPayment[] }) => (p.payments ?? p.collections ?? []).reduce((a, x) => a + x.amount, 0)
export type DueStatus = 'paid' | 'partly_paid' | 'overdue' | 'open'
export function dueStatus(amount: number, paid: number, dueAt: string): DueStatus {
  if (paid >= amount) return 'paid'
  if (new Date(dueAt).getTime() < Date.now()) return 'overdue'
  return paid > 0 ? 'partly_paid' : 'open'
}

export const isToday = (iso: string) => dayKey(new Date(iso)) === dayKey(new Date())
export const lowStock = (s: State) => s.stock.filter((i) => i.onHand < i.min)
export const toOrder = (s: State) => {
  const onOrder = new Set(s.pos.filter((p) => p.status === 'draft' || p.status === 'sent' || p.status === 'partly_received').flatMap((p) => p.lines.map((l) => l.stockId)))
  return lowStock(s).filter((i) => !onOrder.has(i.id))
}

export function signIn(personId: string) {
  act((s) => {
    s.session = { personId, at: nowIso() }
    const p = s.people.find((x) => x.id === personId)
    if (p) p.lastActive = nowIso()
    log(s, 'session.sign_in', p?.name ?? 'Unknown', 'Email code accepted')
  })
}
export const signOut = () => act((s) => {
  log(s, 'session.sign_out', me(s)?.name ?? '')
  s.session = undefined
  if (!s.userSession) s.apiToken = undefined
})

export function canSignIn(s: State, email: string, opts: { staff?: boolean } = {}): { ok: true; person: Person } | { ok: false; reason: string } {
  const p = s.people.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
  if (!p) return { ok: false, reason: 'This email has no invite for Puzzles. Ask the owner to invite you.' }
  if (p.status === 'revoked') return { ok: false, reason: 'Access for this email was revoked. Ask the owner to restore it.' }
  if (p.status === 'expired') return { ok: false, reason: 'This invite expired. Ask the owner to send a new one.' }
  if (!opts.staff && !p.roles.some((r) => r === 'admin' || r === 'master_admin')) return { ok: false, reason: 'The web dashboard is for admins and the owner. Use the Puzzles staff app for the kitchen and floor.' }
  return { ok: true, person: p }
}

export const updateSettings = (patch: Partial<Settings>) => act((s) => {
  const changed = Object.keys(patch).join(', ')
  Object.assign(s.settings, patch)
  log(s, 'settings.update', 'Outlet settings', changed)
})

export function invitePerson(name: string, email: string, roles: Role[]) {
  act((s) => {
    s.people.push({ id: newId(), name, email, roles, status: 'invited', invitedAt: nowIso() })
    log(s, 'person.invite', name, roles.map(roleLabel).join(', '))
  })
}
export const setRoles = (id: string, roles: Role[]) => act((s) => {
  const p = s.people.find((x) => x.id === id)!
  p.roles = roles
  log(s, 'person.roles', p.name, roles.map(roleLabel).join(', '))
})
export const setPersonStatus = (id: string, status: Person['status'], reason?: string) => act((s) => {
  const p = s.people.find((x) => x.id === id)!
  p.status = status
  log(s, status === 'revoked' ? 'person.revoke' : 'person.restore', p.name, status === 'revoked' ? 'Signed out of every device' : 'Access restored', reason)
})
export const resendInvite = (id: string) => act((s) => {
  const p = s.people.find((x) => x.id === id)!
  p.invitedAt = nowIso()
  p.status = 'invited'
  log(s, 'person.invite_resend', p.name)
})
export const transferOwnership = (id: string) => act((s) => {
  const from = me(s)!
  const to = s.people.find((x) => x.id === id)!
  from.roles = from.roles.filter((r) => r !== 'master_admin').concat(from.roles.includes('admin') ? [] : ['admin'])
  to.roles = ['master_admin', ...to.roles.filter((r) => r !== 'admin' && r !== 'master_admin')]
  log(s, 'person.transfer_owner', to.name, `From ${from.name}`)
})

export const roleLabel = (r: Role) => ({ master_admin: 'Owner', admin: 'Admin', kitchen_admin: 'Kitchen', waiter: 'Waiter' })[r]

export const upsertCategory = (c: Category) => act((s) => {
  const i = s.categories.findIndex((x) => x.id === c.id)
  if (i >= 0) s.categories[i] = c
  else s.categories.push({ ...c, order: s.categories.length })
  log(s, i >= 0 ? 'menu.category_edit' : 'menu.category_add', c.name)
})
export const deleteCategory = (id: string) => act((s) => {
  const c = s.categories.find((x) => x.id === id)!
  s.categories = s.categories.filter((x) => x.id !== id)
  s.menu = s.menu.filter((m) => m.categoryId !== id)
  log(s, 'menu.category_delete', c.name)
})
export const moveCategory = (id: string, dir: -1 | 1) => act((s) => {
  const list = [...s.categories].sort((a, b) => a.order - b.order)
  const i = list.findIndex((c) => c.id === id)
  const j = i + dir
  if (j < 0 || j >= list.length) return
  ;[list[i], list[j]] = [list[j], list[i]]
  list.forEach((c, k) => (c.order = k))
  s.categories = list
})
export function upsertItem(item: MenuItem) {
  act((s) => {
    const i = s.menu.findIndex((x) => x.id === item.id)
    if (i >= 0) {
      const old = s.menu[i]
      if (old.price !== item.price) log(s, 'menu.price', item.name, `Price ${money(s, old.price)} → ${money(s, item.price)}`)
      else log(s, 'menu.item_edit', item.name)
      s.menu[i] = item
    } else {
      s.menu.push(item)
      log(s, 'menu.item_add', item.name, money(s, item.price))
    }
  })
}
export const deleteItem = (id: string) => act((s) => {
  const m = s.menu.find((x) => x.id === id)!
  s.menu = s.menu.filter((x) => x.id !== id)
  log(s, 'menu.item_delete', m.name)
})
export const toggleAvailable = (id: string) => act((s) => {
  const m = s.menu.find((x) => x.id === id)!
  m.available = !m.available
  log(s, m.available ? 'menu.available' : 'menu.unavailable', m.name)
})
export const upsertModGroup = (g: ModGroup) => act((s) => {
  const i = s.modGroups.findIndex((x) => x.id === g.id)
  if (i >= 0) s.modGroups[i] = g
  else s.modGroups.push(g)
  log(s, 'menu.modifiers', g.name)
})
export const deleteModGroup = (id: string) => act((s) => {
  s.modGroups = s.modGroups.filter((g) => g.id !== id)
  s.menu.forEach((m) => (m.modGroupIds = m.modGroupIds.filter((x) => x !== id)))
})
export const updateStation = (id: string, warnMin: number, lateMin: number) => act((s) => {
  const st = s.stations.find((x) => x.id === id)!
  st.warnMin = warnMin
  st.lateMin = lateMin
  log(s, 'station.timers', st.name, `${warnMin} / ${lateMin} min`)
})

const code = (len: number) => String(Math.floor(Math.random() * 10 ** len)).padStart(len, '0')

export function openTable(tableId: string, guests: number) {
  act((s) => {
    const t = s.tables.find((x) => x.id === tableId)!
    const a = actor(s)
    const tab: Tab = { id: newId(), no: s.nextOrderNo++, kind: 'bill', channel: 'dine_in', tableId, tableLabel: t.label, guests, openedAt: nowIso(), lines: [], payments: [], status: 'open', createdBy: a.first }
    s.tabs.push(tab)
    Object.assign(t, { state: 'seated', guests, seatedAt: nowIso(), tabId: tab.id, code: code(s.settings.codeLength), reservedFor: undefined, server: t.server ?? 'Anjali' })
    log(s, 'table.open', `Table ${t.label}`, `${guests} guests`)
  })
}
export const closeEmptyTable = (tableId: string) => act((s) => {
  const t = s.tables.find((x) => x.id === tableId)!
  s.tabs = s.tabs.filter((x) => x.id !== t.tabId)
  Object.assign(t, { state: 'free', guests: undefined, seatedAt: undefined, tabId: undefined, code: undefined, request: undefined })
  log(s, 'table.close', `Table ${t.label}`, 'Closed without an order')
})
export const markClean = (tableId: string) => act((s) => {
  const t = s.tables.find((x) => x.id === tableId)!
  Object.assign(t, { state: 'free', guests: undefined, seatedAt: undefined, tabId: undefined, code: undefined, request: undefined })
  log(s, 'table.reset', `Table ${t.label}`)
})
export const holdTable = (tableId: string, note: string) => act((s) => {
  const t = s.tables.find((x) => x.id === tableId)!
  Object.assign(t, { state: 'reserved', reservedFor: note })
  log(s, 'table.hold', `Table ${t.label}`, note)
})
export const releaseTable = (tableId: string) => act((s) => {
  const t = s.tables.find((x) => x.id === tableId)!
  Object.assign(t, { state: 'free', reservedFor: undefined })
})
export const newCode = (tableId: string) => act((s) => {
  const t = s.tables.find((x) => x.id === tableId)!
  t.code = code(s.settings.codeLength)
  log(s, 'table.code_reset', `Table ${t.label}`, 'Old code stopped working')
})
export const ackRequest = (tableId: string, close = false) => act((s) => {
  const t = s.tables.find((x) => x.id === tableId)!
  if (!t.request) return
  if (close) t.request = undefined
  else t.request.acked = true
})
export const requestBill = (tabId: string) => act((s) => {
  const tab = s.tabs.find((x) => x.id === tabId)!
  if (tab.status === 'open') tab.status = 'requested'
  const t = s.tables.find((x) => x.id === tab.tableId)
  if (t) t.state = 'bill_requested'
})
export const moveTab = (tabId: string, toTableId: string) => act((s) => {
  const tab = s.tabs.find((x) => x.id === tabId)!
  const from = s.tables.find((x) => x.id === tab.tableId)!
  const to = s.tables.find((x) => x.id === toTableId)!
  Object.assign(to, { state: from.state, guests: from.guests, seatedAt: from.seatedAt, tabId: tab.id, code: from.code, server: from.server, request: from.request })
  Object.assign(from, { state: 'cleaning', guests: undefined, seatedAt: undefined, tabId: undefined, code: undefined, request: undefined })
  tab.tableId = to.id
  tab.tableLabel = to.label
  log(s, 'table.move', `Table ${from.label} → ${to.label}`)
})
export const upsertTable = (t: Pick<DiningTable, 'id' | 'label' | 'areaId' | 'seats' | 'shape'>) => act((s) => {
  const i = s.tables.findIndex((x) => x.id === t.id)
  if (i >= 0) Object.assign(s.tables[i], t)
  else s.tables.push({ x: 480 + (s.tables.filter((x) => x.areaId === t.areaId).length % 4) * 24, y: 336, ...t, state: 'free' })
  log(s, i >= 0 ? 'table.edit' : 'table.add', `Table ${t.label}`, `${t.seats} seats`)
})
export const placeTable = (id: string, x: number, y: number, rot?: number) => act((s) => {
  const t = s.tables.find((z) => z.id === id)
  if (!t) return
  t.x = x
  t.y = y
  if (rot !== undefined) t.rot = rot
})
export const deleteTable = (id: string) => act((s) => {
  const t = s.tables.find((x) => x.id === id)!
  s.tables = s.tables.filter((x) => x.id !== id)
  log(s, 'table.delete', `Table ${t.label}`)
})
export const upsertArea = (a: Area) => act((s) => {
  const i = s.areas.findIndex((x) => x.id === a.id)
  if (i >= 0) s.areas[i] = a
  else s.areas.push(a)
})

export type DraftLine = { itemId: string; qty: number; mods?: string; extra: number; note?: string; course: number }
export function placeOrder(input: { channel: Channel; tableId?: string; name?: string; guests?: number; lines: DraftLine[] }) {
  let no = 0
  act((s) => {
    const a = actor(s)
    const at = nowIso()
    const lines: Line[] = input.lines.map((d) => {
      const m = s.menu.find((x) => x.id === d.itemId)!
      return { id: newId(), itemId: m.id, name: m.name, qty: d.qty, price: m.price + d.extra, mods: d.mods, note: d.note, course: d.course, state: d.course > 1 ? 'held' : 'sent', origin: { kind: 'staff', name: a.first }, at }
    })
    if (input.channel === 'dine_in' && input.tableId) {
      const t = s.tables.find((x) => x.id === input.tableId)!
      let tab = s.tabs.find((x) => x.id === t.tabId)
      if (!tab) {
        tab = { id: newId(), no: s.nextOrderNo++, kind: 'bill', channel: 'dine_in', tableId: t.id, tableLabel: t.label, guests: input.guests ?? 2, openedAt: at, lines: [], payments: [], status: 'open', createdBy: a.first }
        s.tabs.push(tab)
        Object.assign(t, { guests: tab.guests, seatedAt: at, tabId: tab.id, code: code(s.settings.codeLength) })
      }
      tab.lines.push(...lines)
      if (tab.status === 'requested') tab.status = 'open'
      t.state = 'ordered'
      no = tab.no
      log(s, 'order.place', `Table ${t.label}`, `${lines.reduce((x, l) => x + l.qty, 0)} items`)
    } else {
      const tab: Tab = { id: newId(), no: s.nextOrderNo++, kind: 'bill', channel: input.channel, guests: 1, name: input.name || 'Walk-in', openedAt: at, lines, payments: [], status: 'open', createdBy: a.first }
      s.tabs.push(tab)
      no = tab.no
      log(s, 'order.place', `${channelLabel(input.channel)} #${tab.no}`, `${lines.reduce((x, l) => x + l.qty, 0)} items`)
    }
  })
  return no
}
export const channelLabel = (c: Channel) => ({ dine_in: 'Dine-in', counter: 'Counter', takeaway: 'Takeaway', phone: 'Phone' })[c]

export const advanceLine = (tabId: string, lineId: string) => act((s) => {
  const tab = s.tabs.find((x) => x.id === tabId)!
  const l = tab.lines.find((x) => x.id === lineId)!
  const next: Record<string, Line['state']> = { held: 'sent', sent: 'preparing', preparing: 'ready', ready: 'served' }
  if (next[l.state]) l.state = next[l.state]
  syncTableState(s, tab)
})
export const fireCourse = (tabId: string) => act((s) => {
  const tab = s.tabs.find((x) => x.id === tabId)!
  const course = Math.min(...tab.lines.filter((l) => l.state === 'held').map((l) => l.course ?? 2))
  tab.lines.forEach((l) => l.state === 'held' && (l.course ?? 2) === course && (l.state = 'sent'))
  syncTableState(s, tab)
  log(s, 'order.fire', tab.tableLabel ? `Table ${tab.tableLabel}` : `#${tab.no}`, 'Held course fired')
})
export const serveAllReady = (tabId: string) => act((s) => {
  const tab = s.tabs.find((x) => x.id === tabId)!
  tab.lines.forEach((l) => l.state === 'ready' && (l.state = 'served'))
  syncTableState(s, tab)
})
function syncTableState(s: State, tab: Tab) {
  const t = s.tables.find((x) => x.id === tab.tableId)
  if (!t || t.state === 'bill_requested') return
  const live = tab.lines.filter((l) => l.state !== 'voided' && l.state !== 'held')
  if (live.length && live.every((l) => l.state === 'served')) t.state = 'served'
  else if (live.length) t.state = 'ordered'
}

export type Result = { ok: true; msg: string } | { ok: false; msg: string; requested?: boolean }

export function voidLine(tabId: string, lineId: string, reason: string): Result {
  const s = load()
  const tab = s.tabs.find((x) => x.id === tabId)!
  const l = tab.lines.find((x) => x.id === lineId)!
  const cooking = ['preparing', 'ready', 'served'].includes(l.state)
  if (cooking && !isOwner(s)) {
    act((d) => {
      d.approvals.unshift({ id: newId(), kind: 'void', at: nowIso(), by: actor(d).name, title: `Void ${l.qty} × ${l.name}${tab.tableLabel ? `, Table ${tab.tableLabel}` : ''}`, detail: `Item is ${l.state}.`, reason, amount: l.price * l.qty, status: 'pending', tabId, lineId })
      notify(d, { kind: 'approval', title: `Void request on ${tab.tableLabel ? `Table ${tab.tableLabel}` : `#${tab.no}`}`, body: `${actor(d).first} asks to void ${l.qty} × ${l.name}.`, href: '/approvals' })
      log(d, 'void.request', tab.tableLabel ? `Table ${tab.tableLabel}` : `#${tab.no}`, `${l.qty} × ${l.name}`, reason)
    })
    return { ok: false, requested: true, msg: 'Cooking has started, so the owner has to approve this void. Request sent.' }
  }
  act((d) => {
    const t2 = d.tabs.find((x) => x.id === tabId)!
    const l2 = t2.lines.find((x) => x.id === lineId)!
    if (l2.state !== 'held') l2.alert = { kind: 'cancelled', by: actor(d).first, at: nowIso() }
    l2.state = 'voided'
    l2.voidReason = reason
    log(d, 'item.void', t2.tableLabel ? `Table ${t2.tableLabel}` : `#${t2.no}`, `${l2.qty} × ${l2.name}`, reason)
    syncTableState(d, t2)
  })
  return { ok: true, msg: `${l.qty} × ${l.name} voided.` }
}

export function applyDiscount(tabId: string, d: { kind: 'percent'; bps: number } | { kind: 'flat'; amount: number }, reason: string): Result {
  const s = load()
  const tab = s.tabs.find((x) => x.id === tabId)!
  const totals = tabTotals(s, tab)
  const bps = d.kind === 'percent' ? d.bps : Math.round((d.amount / Math.max(totals.subtotal, 1)) * 10_000)
  if (bps <= 0 || bps > 10_000) return { ok: false, msg: 'A discount must be more than nothing and no more than the whole bill.' }
  if (bps > s.settings.discountLimitBps && !isOwner(s)) {
    act((x) => {
      x.approvals.unshift({ id: newId(), kind: 'discount', at: nowIso(), by: actor(x).name, title: `${d.kind === 'percent' ? `${d.bps / 100}%` : money(x, d.amount)} off ${tab.tableLabel ? `Table ${tab.tableLabel}` : `#${tab.no}`}`, detail: `Admin limit is ${x.settings.discountLimitBps / 100}%.`, reason, amount: d.kind === 'flat' ? d.amount : applyBps(totals.subtotal, d.bps), status: 'pending', tabId, bps })
      notify(x, { kind: 'approval', title: 'Discount over the limit', body: `${actor(x).first} asks for ${bps / 100}% off.`, href: '/approvals' })
      log(x, 'discount.request', tab.tableLabel ? `Table ${tab.tableLabel}` : `#${tab.no}`, `${bps / 100}%`, reason)
    })
    return { ok: false, requested: true, msg: `Above your ${s.settings.discountLimitBps / 100}% limit. Sent to the owner for approval.` }
  }
  act((x) => {
    const t = x.tabs.find((y) => y.id === tabId)!
    const by = actor(x).first
    t.discount = d.kind === 'percent' ? { kind: 'percent', bps: d.bps, reason, by } : { kind: 'flat', amount: d.amount, reason, by }
    log(x, 'bill.discount', `Bill for ${t.tableLabel ? `Table ${t.tableLabel}` : `#${t.no}`}`, d.kind === 'percent' ? `${d.bps / 100}% off` : `${money(x, d.amount)} off`, reason)
  })
  return { ok: true, msg: 'Discount applied.' }
}
export const removeDiscount = (tabId: string) => act((s) => {
  const t = s.tabs.find((x) => x.id === tabId)!
  t.discount = undefined
  if (t.offer) {
    const o = s.users.find((u) => u.id === t.offer!.userId)?.offers.find((x) => x.id === t.offer!.offerId)
    if (o) o.usedAt = undefined
    t.offer = undefined
  }
  log(s, 'bill.discount_remove', `#${t.no}`)
})

export function applyOffer(tabId: string, userId: string, offerId: string): Result {
  const s = load()
  const tab = s.tabs.find((x) => x.id === tabId)
  const o = s.users.find((u) => u.id === userId)?.offers.find((x) => x.id === offerId)
  if (!tab || !o) return { ok: false, msg: 'That offer is not on this account.' }
  if (o.usedAt || o.expiresAt < nowIso()) return { ok: false, msg: 'That offer is used or expired.' }
  if (tab.discount) return { ok: false, msg: 'Remove the current discount first. A bill takes one discount.' }
  const r = offerDiscount(s, tab, o)
  if (!r.ok) return r
  if (r.bps > s.settings.discountLimitBps && !isOwner(s)) return { ok: false, msg: `This offer is above your ${s.settings.discountLimitBps / 100}% limit. Ask the owner to apply it.` }
  act((x) => {
    const t = x.tabs.find((y) => y.id === tabId)!
    const by = actor(x).first
    const reason = `${o.title} (${o.code})`
    t.discount = r.d.kind === 'percent' ? { kind: 'percent', bps: r.d.bps, reason, by } : { kind: 'flat', amount: r.d.amount, reason, by }
    t.userId = userId
    t.offer = { userId, offerId, code: o.code }
    x.users.find((u) => u.id === userId)!.offers.find((y) => y.id === offerId)!.usedAt = nowIso()
    log(x, 'bill.offer', `Bill for ${t.tableLabel ? `Table ${t.tableLabel}` : `#${t.no}`}`, o.code, o.title)
  })
  return { ok: true, msg: `${o.title} applied.` }
}

export function recordPayment(tabId: string, method: PayMethod, amount: number, ref?: string, customerId?: string) {
  act((s) => {
    const tab = s.tabs.find((x) => x.id === tabId)!
    const a = actor(s)
    tab.payments.push({ id: newId(), method, amount, at: nowIso(), by: a.first, ref, customerId })
    if (method === 'credit' && customerId) {
      if (!tab.billNo) tab.billNo = s.nextBillNo++
      s.receivables.unshift({ id: newId(), customerId, billNo: tab.billNo, amount, issuedAt: nowIso(), dueAt: new Date(Date.now() + 30 * 86_400_000).toISOString(), collections: [] })
    }
    const t = tabTotals(s, tab)
    if (t.paid >= t.total) {
      tab.status = 'paid'
      tab.closedAt = nowIso()
      if (!tab.billNo) tab.billNo = s.nextBillNo++
      if (!tab.receiptKey) tab.receiptKey = newId().replace(/-/g, '').slice(-16)
      tab.lines.forEach((l) => l.state !== 'voided' && (l.state = 'served'))
      creditUser(s, tab)
      const table = s.tables.find((x) => x.id === tab.tableId)
      if (table && table.tabId === tab.id) Object.assign(table, { state: 'cleaning', code: undefined, request: undefined, tabId: undefined })
    } else tab.status = 'partially_paid'
    log(s, 'payment.record', `Bill #${tab.billNo ?? tab.no}`, `${methodLabel(method)} ${money(s, amount)}`)
  })
}
export const methodLabel = (m: PayMethod | ClearMethod | 'bank') => ({ cash: 'Cash', card: 'Card', qr: 'QR', credit: 'Credit account', bank: 'Bank transfer' })[m]

export const refundedOf = (s: State, tab: Tab) => s.tabs.filter((x) => x.kind === 'credit_note' && tab.billNo && x.refOf === String(tab.billNo)).reduce((a, x) => a + x.lines.reduce((b, l) => b + l.price * l.qty, 0), 0)

export function requestRefund(tabId: string, amount: number, reason: string): Result {
  const s = load()
  const tab = s.tabs.find((x) => x.id === tabId)!
  const left = tabTotals(s, tab).total - refundedOf(s, tab)
  if (amount <= 0 || amount > left) return { ok: false, msg: `Only ${money(s, Math.max(left, 0))} is left to refund on this bill.` }
  if (isOwner(s)) {
    act((x) => issueCreditNote(x, tabId, amount, reason))
    return { ok: true, msg: `Credit note issued for ${money(s, amount)}.` }
  }
  act((x) => {
    x.approvals.unshift({ id: newId(), kind: 'refund', at: nowIso(), by: actor(x).name, title: `Refund ${money(x, amount)} on bill #${tab.billNo}`, detail: `Bill paid ${tab.payments.map((p) => methodLabel(p.method)).join(' + ')}.`, reason, amount, status: 'pending', tabId })
    notify(x, { kind: 'approval', title: 'Refund request', body: `${actor(x).first} asks to refund ${money(x, amount)} on bill #${tab.billNo}.`, href: '/approvals' })
    log(x, 'refund.request', `Bill #${tab.billNo}`, money(x, amount), reason)
  })
  return { ok: false, requested: true, msg: 'Refund request sent to the owner.' }
}
function issueCreditNote(s: State, tabId: string, amount: number, reason: string) {
  const orig = s.tabs.find((x) => x.id === tabId)
  const no = s.nextBillNo++
  s.tabs.push({ id: newId(), no: s.nextOrderNo++, billNo: no, kind: 'credit_note', refOf: orig?.billNo ? String(orig.billNo) : undefined, channel: orig?.channel ?? 'counter', guests: 0, name: orig?.billNo ? `Credit note for #${orig.billNo}` : 'Credit note', openedAt: nowIso(), closedAt: nowIso(), lines: [{ id: newId(), itemId: '', name: reason, qty: 1, price: amount, state: 'served', origin: { kind: 'staff', name: actor(s).first }, at: nowIso() }], payments: [{ id: newId(), method: orig?.payments[0]?.method ?? 'cash', amount: -amount, at: nowIso(), by: actor(s).first }], status: 'paid', createdBy: actor(s).first })
  if (orig) reverseUser(s, orig, s.tabs[s.tabs.length - 1]!, amount)
  log(s, 'bill.credit_note', `Credit note #${no}`, money(s, amount), reason)
}

export function decideApproval(id: string, approve: boolean, note?: string) {
  act((s) => {
    const a = s.approvals.find((x) => x.id === id)!
    a.status = approve ? 'approved' : 'rejected'
    a.decidedBy = actor(s).name
    a.decidedAt = nowIso()
    if (approve) {
      const tab = s.tabs.find((x) => x.id === a.tabId)
      if (a.kind === 'void' && tab) {
        const l = tab.lines.find((x) => x.id === a.lineId)
        if (l) {
          if (l.state !== 'held') l.alert = { kind: 'cancelled', by: a.by.split(' ')[0], at: nowIso() }
          l.state = 'voided'
          l.voidReason = a.reason
          syncTableState(s, tab)
        }
      }
      if (a.kind === 'discount' && tab) tab.discount = { kind: 'percent', bps: a.bps ?? 0, reason: a.reason, by: a.by.split(' ')[0] }
      if (a.kind === 'refund' && tab) issueCreditNote(s, tab.id, Math.min(a.amount, Math.max(tabTotals(s, tab).total - refundedOf(s, tab), 0)), a.reason)
    }
    log(s, approve ? 'approval.approve' : 'approval.reject', a.title, undefined, note || a.reason)
  })
}

export function openShift(float: number) {
  act((s) => {
    s.shifts.unshift({ id: newId(), openedAt: nowIso(), openedBy: actor(s).name, float })
    log(s, 'shift.open', 'Cash shift', `Float ${money(s, float)}`)
  })
}
export function expectedCash(s: State) {
  const sh = s.shifts.find((x) => !x.closedAt)
  if (!sh) return 0
  const since = new Date(sh.openedAt).getTime()
  const cash = s.tabs.flatMap((t) => t.payments).filter((p) => p.method === 'cash' && new Date(p.at).getTime() >= since).reduce((a, p) => a + p.amount, 0)
  return sh.float + cash
}
export function closeShift(counted: number, note?: string) {
  let diff = 0
  act((s) => {
    const sh = s.shifts.find((x) => !x.closedAt)!
    const expected = expectedCash(s)
    diff = counted - expected
    Object.assign(sh, { closedAt: nowIso(), closedBy: actor(s).name, counted, expected, note })
    log(s, 'shift.close', 'Cash shift', `Counted ${money(s, counted)}, ${diff === 0 ? 'no difference' : `difference ${money(s, diff)}`}`, note)
    if (diff !== 0) notify(s, { kind: 'cash', title: `Cash ${diff < 0 ? 'short' : 'over'} by ${money(s, Math.abs(diff))}`, body: `${actor(s).first} closed the shift ${money(s, Math.abs(diff))} ${diff < 0 ? 'short' : 'over'}.`, href: '/cash' })
  })
  return diff
}

export function todayClearance(s: State) {
  const today = dayKey(new Date())
  const pays = s.tabs.filter((t) => t.closedAt && isToday(t.closedAt)).flatMap((t) => t.payments)
  const rec = (m: ClearMethod) => pays.filter((p) => p.method === m).reduce((a, p) => a + p.amount, 0)
  return s.clearances.find((c) => c.date === today) ?? { date: today, closed: false, deposits: [], lines: (['cash', 'card', 'qr'] as const).map((m) => ({ method: m, recorded: rec(m), status: 'pending' as const })) }
}
export function setClearance(date: string, method: ClearMethod, actual: number, flagged: boolean, note?: string) {
  act((s) => {
    let c = s.clearances.find((x) => x.date === date)
    if (!c) {
      c = structuredClone(todayClearance(s))
      s.clearances.unshift(c)
    }
    const l = c.lines.find((x) => x.method === method)!
    Object.assign(l, { actual, status: flagged ? 'flagged' : 'cleared', note })
    log(s, flagged ? 'clearance.flag' : 'clearance.clear', `${methodLabel(method)}, ${date}`, `Arrived ${money(s, actual)} of ${money(s, l.recorded)}`, note)
  })
}
export function addDeposit(date: string, amount: number, bank: string, ref: string) {
  act((s) => {
    let c = s.clearances.find((x) => x.date === date)
    if (!c) {
      c = structuredClone(todayClearance(s))
      s.clearances.unshift(c)
    }
    c.deposits.push({ id: newId(), amount, bank, ref, at: nowIso(), by: actor(s).name })
    log(s, 'clearance.deposit', bank, money(s, amount), ref)
  })
}
export function closeDay(date: string) {
  act((s) => {
    let c = s.clearances.find((x) => x.date === date)
    if (!c) {
      c = structuredClone(todayClearance(s))
      s.clearances.unshift(c)
    }
    c.closed = true
    c.closedBy = actor(s).name
    c.closedAt = nowIso()
    log(s, 'clearance.close', `Day ${date}`, 'Bills locked against new payments')
  })
}

export const upsertStock = (i: StockItem) => act((s) => {
  const k = s.stock.findIndex((x) => x.id === i.id)
  if (k >= 0) s.stock[k] = i
  else s.stock.push(i)
  log(s, k >= 0 ? 'stock.edit' : 'stock.add', i.name)
})
export const deleteStock = (id: string) => act((s) => {
  const i = s.stock.find((x) => x.id === id)!
  s.stock = s.stock.filter((x) => x.id !== id)
  log(s, 'stock.delete', i.name)
})
export function recordCount(lines: { stockId: string; counted: number }[]) {
  act((s) => {
    const out = lines.map((l) => {
      const i = s.stock.find((x) => x.id === l.stockId)!
      const expected = i.onHand
      i.onHand = l.counted
      i.countedAt = nowIso()
      return { stockId: l.stockId, expected, counted: l.counted }
    })
    s.counts.unshift({ id: newId(), at: nowIso(), by: actor(s).name, lines: out })
    log(s, 'stock.count', `${out.length} items`, `${out.filter((o) => o.expected !== o.counted).length} differences`)
  })
}
export function logWaste(stockId: string, qty: number, reason: string) {
  act((s) => {
    const i = s.stock.find((x) => x.id === stockId)!
    i.onHand = Math.max(0, +(i.onHand - qty).toFixed(2))
    s.waste.unshift({ id: newId(), stockId, qty, reason, at: nowIso(), by: actor(s).name })
    log(s, 'stock.waste', i.name, `${qty} ${i.unit}`, reason)
  })
}

export const upsertSupplier = (x: Supplier) => act((s) => {
  const k = s.suppliers.findIndex((y) => y.id === x.id)
  if (k >= 0) s.suppliers[k] = x
  else s.suppliers.push(x)
  log(s, k >= 0 ? 'supplier.edit' : 'supplier.add', x.name)
})
export function createPO(supplierId: string, lines: Omit<POLine, 'received'>[], send: boolean) {
  act((s) => {
    const sup = s.suppliers.find((x) => x.id === supplierId)!
    const po = { id: newId(), no: s.nextPoNo++, supplierId, status: send ? ('sent' as const) : ('draft' as const), createdAt: nowIso(), sentAt: send ? nowIso() : undefined, expectedAt: new Date(Date.now() + 86_400_000).toISOString(), lines: lines.map((l) => ({ ...l, received: 0 })) }
    s.pos.unshift(po)
    log(s, send ? 'po.send' : 'po.draft', `PO-${po.no}`, `${sup.name}, ${lines.length} lines`)
  })
}
export const sendPO = (id: string) => act((s) => {
  const po = s.pos.find((x) => x.id === id)!
  po.status = 'sent'
  po.sentAt = nowIso()
  log(s, 'po.send', `PO-${po.no}`, 'Emailed to the supplier')
})
export const cancelPO = (id: string) => act((s) => {
  const po = s.pos.find((x) => x.id === id)!
  po.status = 'cancelled'
  log(s, 'po.cancel', `PO-${po.no}`)
})
export function receivePO(id: string, received: Record<string, number>, makePayable: boolean) {
  act((s) => {
    const po = s.pos.find((x) => x.id === id)!
    const sup = s.suppliers.find((x) => x.id === po.supplierId)!
    let value = 0
    po.lines.forEach((l) => {
      const q = received[l.stockId] ?? 0
      if (!q) return
      l.received += q
      value += q * l.cost
      const item = s.stock.find((x) => x.id === l.stockId)
      if (item) {
        const total = item.onHand * item.cost + q * l.cost
        item.onHand = +(item.onHand + q).toFixed(2)
        item.cost = Math.round(total / Math.max(item.onHand, 0.001))
      }
    })
    po.status = po.lines.every((l) => l.received >= l.qty) ? 'received' : 'partly_received'
    if (makePayable && value > 0) {
      const p: Payable = { id: newId(), vendor: sup.name, category: 'supplier', description: `Goods received on PO-${po.no}`, amount: value, issuedAt: nowIso(), dueAt: new Date(Date.now() + sup.termsDays * 86_400_000).toISOString(), payments: [], supplierId: sup.id }
      s.payables.unshift(p)
      po.payableId = p.id
    }
    log(s, 'po.receive', `PO-${po.no}`, `${money(s, value)} of stock`)
  })
}

export const addPayable = (p: Omit<Payable, 'id' | 'payments' | 'issuedAt'>) => act((s) => {
  s.payables.unshift({ ...p, id: newId(), payments: [], issuedAt: nowIso() })
  log(s, 'payable.add', p.vendor, money(s, p.amount), p.description)
})
export const deletePayable = (id: string) => act((s) => {
  const p = s.payables.find((x) => x.id === id)!
  s.payables = s.payables.filter((x) => x.id !== id)
  log(s, 'payable.delete', p.vendor, money(s, p.amount))
})
export const payPayable = (id: string, amount: number, method: OutPayment['method'], ref?: string) => act((s) => {
  const p = s.payables.find((x) => x.id === id)!
  p.payments.push({ id: newId(), amount, method, at: nowIso(), by: actor(s).name, ref })
  log(s, 'payable.pay', p.vendor, `${methodLabel(method)} ${money(s, amount)}`, ref)
})

export const upsertCustomer = (c: CreditCustomer) => act((s) => {
  const k = s.customers.findIndex((x) => x.id === c.id)
  if (k >= 0) s.customers[k] = c
  else s.customers.push(c)
  log(s, k >= 0 ? 'customer.edit' : 'customer.add', c.name)
})
export const collect = (id: string, amount: number, method: OutPayment['method'], ref?: string) => act((s) => {
  const r = s.receivables.find((x) => x.id === id)!
  const c = s.customers.find((x) => x.id === r.customerId)!
  r.collections.push({ id: newId(), amount, method, at: nowIso(), by: actor(s).name, ref })
  log(s, 'receivable.collect', c.name, `${methodLabel(method)} ${money(s, amount)}`, `Bill #${r.billNo}`)
})
export const remindCustomer = (customerId: string) => act((s) => {
  const c = s.customers.find((x) => x.id === customerId)!
  s.receivables.filter((r) => r.customerId === customerId).forEach((r) => (r.lastReminder = nowIso()))
  log(s, 'receivable.remind', c.name, `Statement emailed to ${c.email}`)
})

export const giveBonus = (guestId: string, points: number, reason: string) => act((s) => {
  const g = s.guests.find((x) => x.id === guestId)!
  g.points += points
  log(s, 'guest.bonus', g.name, `+${points} points`, reason)
})
export const resolveFeedback = (id: string) => act((s) => {
  const f = s.feedback.find((x) => x.id === id)!
  f.resolved = true
  log(s, 'feedback.resolve', f.guest, `${f.rating} stars`)
})

export const setBookingStatus = (id: string, status: Booking['status']) => {
  act((s) => {
    const b = s.bookings.find((x) => x.id === id)!
    b.status = status
    log(s, `booking.${status}`, b.name, `${b.party} guests`)
  })
  bookingMail(id)
}

export function bookingMail(id: string) {
  const b = getState().bookings.find((x) => x.id === id)
  if (!b || (b.status !== 'confirmed' && b.status !== 'cancelled')) return
  if (b.status === 'cancelled' && b.reminderId) mail({ kind: 'cancel', id: b.reminderId })
  const who = b.name || b.email
  const done = (r: Record<string, unknown>) => b.status === 'cancelled' ? `Cancellation email sent to ${who}.` : r.reminder === false ? `Confirmation email sent to ${who}. The reminder could not be scheduled.` : `Confirmation email sent to ${who}.`
  mail({ kind: 'booking', status: b.status, to: b.email, name: b.name, party: b.party, at: b.at, when: `${fmtDateLong(b.at)}, ${fmtTime(b.at)}` }, done).then((r) => {
    const reminderId = typeof r?.reminderId === 'string' ? r.reminderId : undefined
    if (reminderId) act((s) => {
      const x = s.bookings.find((y) => y.id === id)
      if (x) x.reminderId = reminderId
    })
  })
}

let api: string | undefined = typeof localStorage !== 'undefined' ? '' : undefined
export const setApi = (url: string | undefined) => {
  api = url
}
export const setApiToken = (token: unknown) => act((s) => {
  s.apiToken = typeof token === 'string' ? token : undefined
})
type MailNote = (msg: string, ok: boolean) => void
let mailNote: MailNote = () => {}
export const onMail = (fn: MailNote) => {
  mailNote = fn
}

export async function mail(body: Record<string, unknown>, done?: (r: Record<string, unknown>) => string): Promise<Record<string, unknown> | null> {
  const fail = (why: string) => {
    mailNote(`Email not sent. ${why}`, false)
    return null
  }
  const session = getState().apiToken
  if (api === undefined) return fail('This app is not connected to the Puzzles server.')
  if (!session) return fail('Sign out, then sign in again with the code we email you.')
  const r = await fetch(`${api}/api/notify`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, session }) }).catch(() => null)
  if (!r) return fail('Check the internet connection and try again.')
  const data = (await r.json().catch(() => null)) as Record<string, unknown> | null
  if (!r.ok || !data) return fail(typeof data?.error === 'string' ? data.error : 'The server did not answer. Try again in a minute.')
  if (done) mailNote(done(data), true)
  return data
}
export const addBooking = (b: Omit<Booking, 'id'>) => act((s) => {
  s.bookings.push({ ...b, id: newId() })
  log(s, 'booking.add', b.name, `${b.party} guests`)
})
export const setWaitStatus = (id: string, status: WaitParty['status']) => {
  act((s) => {
    const w = s.waitlist.find((x) => x.id === id)!
    w.status = status
  })
  const s = getState()
  const w = s.waitlist.find((x) => x.id === id)
  const u = w?.userId ? s.users.find((x) => x.id === w.userId) : undefined
  if (status === 'notified' && u) mail({ kind: 'waitlist', to: u.email, name: u.name }, () => `Table-ready email sent to ${u.name || u.email}.`)
}
export const addWait = (name: string, party: number, quoted: number) => act((s) => {
  s.waitlist.push({ id: newId(), name, party, quoted, joinedAt: nowIso(), status: 'waiting' })
})

export const stationOf = (s: Pick<State, 'menu'>, line: Line) => s.menu.find((m) => m.id === line.itemId)?.stationId

export type Ticket = { tab: Tab; stationId: string; lines: Line[]; alerts: Line[]; held: number; since: string; started: boolean }

export function ticketsFor(s: State, stationId: string): Ticket[] {
  const out: Ticket[] = []
  for (const tab of s.tabs) {
    if (tab.kind !== 'bill' || tab.status === 'voided') continue
    const mine = tab.lines.filter((l) => stationOf(s, l) === stationId)
    const lines = mine.filter((l) => l.state === 'sent' || l.state === 'preparing')
    const alerts = mine.filter((l) => l.alert && !l.alert.acked)
    const held = mine.filter((l) => l.state === 'held')
    if (!lines.length && !alerts.length && !held.length) continue
    const since = lines.reduce((a, l) => (l.at < a ? l.at : a), lines[0]?.at ?? alerts[0]?.at ?? held[0]!.at)
    out.push({ tab, stationId, lines, alerts, held: held.length, since, started: lines.some((l) => l.state === 'preparing') })
  }
  const order = s.ticketOrder[stationId] ?? []
  const rank = (id: string) => {
    const i = order.indexOf(id)
    return i < 0 ? Number.MAX_SAFE_INTEGER : i
  }
  return out.sort((a, b) => rank(a.tab.id) - rank(b.tab.id) || a.since.localeCompare(b.since))
}

export function allDayCounts(s: State, stationId: string) {
  const counts = new Map<string, number>()
  for (const t of ticketsFor(s, stationId)) for (const l of t.lines) counts.set(l.itemId, (counts.get(l.itemId) ?? 0) + l.qty)
  return s.menu.filter((m) => m.stationId === stationId).map((m) => ({ item: m, qty: counts.get(m.id) ?? 0 })).sort((a, b) => b.qty - a.qty || a.item.name.localeCompare(b.item.name))
}

const ticketTarget = (tab: Tab) => (tab.tableLabel ? `Table ${tab.tableLabel}` : `#${tab.no}`)

export const startTicket = (tabId: string, stationId: string) => act((s) => {
  const tab = s.tabs.find((x) => x.id === tabId)!
  const at = nowIso()
  tab.lines.forEach((l) => {
    if (l.state === 'sent' && stationOf(s, l) === stationId) {
      l.state = 'preparing'
      l.startedAt = at
    }
  })
  log(s, 'kitchen.start', ticketTarget(tab), s.stations.find((x) => x.id === stationId)?.name)
})

export const bumpLine = (tabId: string, lineId: string) => act((s) => {
  const tab = s.tabs.find((x) => x.id === tabId)!
  const l = tab.lines.find((x) => x.id === lineId)!
  if (l.state === 'sent') l.startedAt = nowIso()
  if (l.state !== 'sent' && l.state !== 'preparing') return
  l.state = 'ready'
  l.readyAt = nowIso()
  log(s, 'kitchen.bump', ticketTarget(tab), `${l.qty} × ${l.name}`)
  syncTableState(s, tab)
})

export const bumpTicket = (tabId: string, stationId: string) => act((s) => {
  const tab = s.tabs.find((x) => x.id === tabId)!
  const at = nowIso()
  tab.lines.forEach((l) => {
    if ((l.state === 'sent' || l.state === 'preparing') && stationOf(s, l) === stationId) {
      l.state = 'ready'
      l.readyAt = at
    }
  })
  s.ticketOrder[stationId] = (s.ticketOrder[stationId] ?? []).filter((id) => id !== tabId)
  log(s, 'kitchen.bump', ticketTarget(tab), 'Whole ticket')
  syncTableState(s, tab)
})

export const ackKitchenAlert = (tabId: string, lineId: string) => act((s) => {
  const l = s.tabs.find((x) => x.id === tabId)?.lines.find((x) => x.id === lineId)
  if (l?.alert) l.alert.acked = true
})

export const moveTicket = (stationId: string, tabId: string, dir: -1 | 1) => act((s) => {
  const ids = ticketsFor(s, stationId).map((t) => t.tab.id)
  const i = ids.indexOf(tabId)
  const j = i + dir
  if (i < 0 || j < 0 || j >= ids.length) return
  ;[ids[i], ids[j]] = [ids[j]!, ids[i]!]
  s.ticketOrder[stationId] = ids
})

export function readyToDeliver(s: State) {
  return s.tabs
    .filter((t) => t.kind === 'bill' && t.status !== 'voided')
    .flatMap((tab) => tab.lines.filter((l) => l.state === 'ready').map((line) => ({ tab, line, since: line.readyAt ?? line.at })))
    .sort((a, b) => a.since.localeCompare(b.since))
}

export const deliverLine = (tabId: string, lineId: string) => act((s) => {
  const tab = s.tabs.find((x) => x.id === tabId)!
  const l = tab.lines.find((x) => x.id === lineId)!
  if (l.state !== 'ready') return
  l.state = 'served'
  log(s, 'order.deliver', ticketTarget(tab), `${l.qty} × ${l.name}`)
  syncTableState(s, tab)
})

export const markNotice = (id: string) => act((s) => {
  const n = s.notices.find((x) => x.id === id)
  if (n) n.read = true
})
export const markAllNotices = () => act((s) => s.notices.forEach((n) => (n.read = true)))

export const discountLabel = (s: State, d?: Discount) => (!d ? '' : d.kind === 'percent' ? `${d.bps / 100}%` : money(s, d.amount))
