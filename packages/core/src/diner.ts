import { newId } from '@resto/domain'
import { current, isDraft } from 'immer'
import { act, bookingMail, getState, mail, money, tabTotals, type DraftLine, type Result } from './store'
import { fmtDateLong } from './format'
import type { Allergen, Audience, AudienceKind, Booking, DinerDiet, GuestRequestKind, Line, Loyalty, MenuItem, Offer, OfferKind, Reward, Seating, Special, State, Tab, User } from './types'

const DAY = 86_400_000
const nowIso = () => new Date().toISOString()
const monthKey = (iso: string) => iso.slice(0, 7)

export const CLAIM_DAYS = 7
export const CAMPAIGN_GAP_DAYS = 7
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const ALLERGENS: Record<Allergen, string> = { peanuts: 'Peanuts', tree_nuts: 'Tree nuts', dairy: 'Dairy', gluten: 'Gluten', egg: 'Egg', soy: 'Soy', sesame: 'Sesame', shellfish: 'Shellfish', fish: 'Fish' }
export const DIETS: Record<DinerDiet, string> = { nonveg: 'Non-veg', veg: 'Veg', eggetarian: 'Eggetarian', vegan: 'Vegan', jain: 'Jain', halal: 'Halal', no_onion_garlic: 'No onion and garlic' }
export const SEATING: Record<Seating, string> = { any: 'Anywhere', window: 'By the window', outdoor: 'Garden', rooftop: 'Rooftop', quiet: 'Quiet corner' }
export const AVOIDS = ['onion', 'garlic', 'mushroom', 'coriander', 'paneer', 'cream']

export const currentUser = (s: State): User | undefined => s.users.find((u) => u.id === s.userSession?.userId)
export const findUser = (s: State, email: string) => s.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase())
export const lifetime = (u: User) => u.ledger.filter((e) => e.points > 0).reduce((a, e) => a + e.points, 0)
export function tierOf(s: Pick<State, 'loyalty'>, u: User) {
  const tiers = [...s.loyalty.tiers].sort((a, b) => a.from - b.from)
  const life = lifetime(u)
  const i = tiers.reduce((k, t, j) => (life >= t.from ? j : k), 0)
  const tier = tiers[i]!
  const next = tiers[i + 1]
  return { tier, next, life, toNext: next ? next.from - life : 0, progress: next ? (life - tier.from) / (next.from - tier.from) : 1 }
}
export function nextReward(s: Pick<State, 'loyalty'>, u: User) {
  const list = [...s.loyalty.rewards].sort((a, b) => a.points - b.points)
  return list.find((r) => r.points > u.points) ?? list[list.length - 1]!
}
export const rewardItem = (s: State, r: Reward) => s.menu.find((m) => m.name === r.itemName)

export function allergensIn(item: MenuItem, u?: User) {
  if (!u) return []
  return (item.allergens ?? []).filter((a) => u.allergies.includes(a))
}
export function avoidsIn(item: MenuItem, u?: User) {
  if (!u) return []
  return (item.contains ?? []).filter((x) => u.avoid.includes(x))
}
export function dietOk(item: MenuItem, diet: DinerDiet) {
  if (diet === 'nonveg' || diet === 'halal') return true
  if (item.diet !== 'veg') return false
  const al = item.allergens ?? []
  const has = item.contains ?? []
  if (diet === 'vegan') return !al.includes('dairy') && !al.includes('egg')
  if (diet === 'jain' || diet === 'no_onion_garlic') return !has.includes('onion') && !has.includes('garlic')
  return true
}

export function challengeProgress(s: State, u: User, at = nowIso()) {
  const mk = monthKey(at)
  const bills = u.bills.filter((b) => b.kind === 'bill' && b.closedAt && monthKey(b.closedAt) === mk)
  const lines = bills.flatMap((b) => b.lines.filter((l) => l.state !== 'voided'))
  return s.loyalty.challenges.map((c) => {
    let have = 0
    if (c.kind === 'visits') have = bills.length
    if (c.kind === 'category') have = lines.filter((l) => s.menu.find((m) => m.id === l.itemId)?.categoryId === c.ref).reduce((a, l) => a + l.qty, 0)
    if (c.kind === 'item') have = lines.filter((l) => l.name === c.ref).reduce((a, l) => a + l.qty, 0)
    return { ...c, have: Math.min(have, c.target), done: have >= c.target, key: `${c.id}:${mk}` }
  })
}

export const activeOrders = (s: State, u: User) => s.tabs.filter((t) => t.userId === u.id && t.status !== 'paid' && t.status !== 'voided')
export const userBookings = (s: State, u: User) => s.bookings.filter((b) => b.userId === u.id).sort((a, b) => a.at.localeCompare(b.at))
export const userWait = (s: State, u: User) => s.waitlist.find((w) => w.userId === u.id && (w.status === 'waiting' || w.status === 'notified'))
export function waitPosition(s: State, id: string) {
  const queue = s.waitlist.filter((w) => w.status === 'waiting' || w.status === 'notified').sort((a, b) => a.joinedAt.localeCompare(b.joinedAt))
  return queue.findIndex((w) => w.id === id) + 1
}
export const unpaidAhead = (s: State, u: User) => activeOrders(s, u).filter((t) => t.pickupAt).reduce((a, t) => a + tabTotals(s, t).due, 0)
export const creditNotesFor = (u: User, billNo?: number) => u.bills.filter((b) => b.kind === 'credit_note' && billNo && b.refOf === String(billNo))
export const unseenOffers = (u: User) => u.offers.filter((o) => !o.seen && !o.usedAt && o.expiresAt > nowIso()).length

const code = (prefix: string) => `${prefix}-${newId().replace(/-/g, '').slice(-4).toUpperCase()}`
const addOffer = (u: User, o: Omit<Offer, 'id' | 'at'>) => u.offers.unshift({ ...o, id: newId(), at: nowIso() })
const addPoints = (u: User, points: number, reason: string, billNo?: number) => {
  if (!points) return
  u.points += points
  u.ledger.unshift({ id: newId(), at: nowIso(), points, reason, billNo })
}
const staffNotice = (s: State, kind: 'request' | 'rating', title: string, body: string, href: string) => s.notices.unshift({ id: newId(), at: nowIso(), kind, title, body, href, read: false })

const weekOf = (iso: string | number) => {
  const d = new Date(iso)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
}

export function streakOf(u: User, at = nowIso()) {
  const weeks = new Set(u.bills.filter((b) => b.kind === 'bill' && b.closedAt).map((b) => weekOf(b.closedAt!)))
  let w = weekOf(at)
  if (!weeks.has(w)) w = weekOf(w - 3 * DAY)
  let n = 0
  while (weeks.has(w)) {
    n++
    w = weekOf(w - 3 * DAY)
  }
  return n
}

export function creditUser(s: State, tab: Tab) {
  if (!tab.userId || tab.pointsPosted !== undefined || tab.status !== 'paid') return
  const u = s.users.find((x) => x.id === tab.userId)
  if (!u) return
  const t = tabTotals(s, tab)
  const double = s.loyalty.doubleDays.includes(new Date(tab.closedAt ?? nowIso()).getDay())
  const points = Math.floor((t.total / 10_000) * s.settings.pointsPer100 * tierOf(s, u).tier.rate * (double ? 2 : 1))
  tab.pointsPosted = points
  addPoints(u, points, double ? `Bill #${tab.billNo}, double points` : `Bill #${tab.billNo}`, tab.billNo)
  u.bills.unshift(structuredClone(isDraft(tab) ? current(tab) : tab))
  const week = weekOf(tab.closedAt ?? nowIso())
  const firstThisWeek = u.bills.filter((b) => b.kind === 'bill' && b.closedAt && weekOf(b.closedAt) === week).length === 1
  const streak = streakOf(u, tab.closedAt)
  const every = s.loyalty.streak.weeks
  if (firstThisWeek && every > 0 && streak > 0 && streak % every === 0) addPoints(u, s.loyalty.streak.bonus, `${streak}-week streak`)
  if (u.referredBy && u.bills.filter((b) => b.kind === 'bill').length === 1) {
    const friend = s.users.find((x) => x.referralCode === u.referredBy)
    addPoints(u, s.loyalty.referral, 'Referral: your first visit')
    if (friend) addPoints(friend, s.loyalty.referral, `Referral: ${u.name.split(' ')[0]} visited`)
  }
  for (const c of challengeProgress(s, u, tab.closedAt)) {
    if (c.done && !u.challengesDone.includes(c.key)) {
      u.challengesDone.push(c.key)
      addPoints(u, c.bonus, `Challenge: ${c.title.toLowerCase()}`)
    }
  }
}

export function reverseUser(s: State, orig: Tab, note: Tab, amount: number) {
  const u = s.users.find((x) => x.id === orig.userId)
  if (!u) return
  const total = tabTotals(s, orig).total
  const back = orig.pointsPosted && total ? Math.round((orig.pointsPosted * amount) / total) : 0
  if (back) addPoints(u, -back, `Refund on bill #${orig.billNo}`, orig.billNo)
  u.bills.unshift(structuredClone(note))
}

function blankUser(email: string): User {
  const name = email.split('@')[0]!.replace(/[^a-z]/gi, ' ').trim()
  const handle = name.replace(/\s+/g, '').toLowerCase().slice(0, 16) || 'guest'
  return { id: newId(), email: email.trim().toLowerCase(), name: '', username: handle, diet: 'nonveg', allergies: [], likes: [], spice: 1, drinks: [], avoid: [], party: 2, seating: 'any', occasions: [], emailOffers: false, push: { orders: true, bookings: true, offers: true }, onboarded: false, joinedAt: nowIso(), points: 0, ledger: [], favourites: [], bills: [], offers: [], referralCode: handle.toUpperCase().slice(0, 10), challengesDone: [], rated: [] }
}

export function userSignIn(email: string) {
  let isNew = false
  act((s) => {
    let u = findUser(s, email)
    if (!u) {
      u = blankUser(email)
      while (s.users.some((x) => x.referralCode === u!.referralCode)) u.referralCode = code(u.referralCode.slice(0, 6))
      s.users.push(u)
      isNew = true
    }
    s.userSession = { userId: u.id, at: nowIso() }
  })
  return { user: currentUser(getState())!, isNew }
}
export const userSignOut = () => act((s) => {
  s.userSession = undefined
  if (!s.session) s.apiToken = undefined
})

export const updateUser = (patch: Partial<User>) => act((s) => {
  const u = currentUser(s)
  if (u) Object.assign(u, patch)
})

export function usernameTaken(s: State, username: string) {
  const me = currentUser(s)
  return s.users.some((u) => u.id !== me?.id && u.username.toLowerCase() === username.trim().toLowerCase())
}

export function finishOnboarding(referral?: string): Result {
  const s = getState()
  const ref = referral?.trim().toUpperCase()
  const me = currentUser(s)
  if (ref && (!s.users.some((u) => u.referralCode === ref) || me?.referralCode === ref)) return { ok: false, msg: 'That referral code does not match anyone. Check it, or leave it empty.' }
  act((d) => {
    const u = currentUser(d)!
    if (u.onboarded) return
    u.onboarded = true
    if (ref) u.referredBy = ref
    addPoints(u, d.loyalty.welcome, 'Welcome to Puzzles')
    addOffer(u, { title: 'A masala chiya on us', body: 'Your first chiya is free. Show this code at the counter or the table.', code: code('HI'), kind: 'item', value: 0, itemId: d.menu.find((m) => m.name === 'Masala chiya')?.id, source: 'welcome', expiresAt: new Date(Date.now() + 30 * DAY).toISOString() })
  })
  return { ok: true, msg: `${s.loyalty.welcome} welcome points added.` }
}

export const toggleFavourite = (itemId: string) => act((s) => {
  const u = currentUser(s)
  if (!u) return
  u.favourites = u.favourites.includes(itemId) ? u.favourites.filter((x) => x !== itemId) : [itemId, ...u.favourites]
})
export const saveCustom = (itemId: string, pick?: { options: string[]; note?: string }) => act((s) => {
  const u = currentUser(s)
  if (!u) return
  const saved = { ...(u.saved ?? {}) }
  if (pick) saved[itemId] = pick
  else delete saved[itemId]
  u.saved = saved
})
export const saveUsual = (lines: DraftLine[]) => act((s) => {
  const u = currentUser(s)
  if (u) u.usual = lines.map((l) => ({ itemId: l.itemId, qty: l.qty, mods: l.mods, extra: l.extra }))
})

const allergyLine = (u?: User) => (u && (u.allergies.length || u.allergyNote) ? `Allergy: ${[...u.allergies.map((a) => ALLERGENS[a].toLowerCase()), u.allergyNote].filter(Boolean).join(', ')}` : undefined)

function buildLines(s: State, lines: DraftLine[], device: string, u?: User, held = false): Line[] {
  const at = nowIso()
  const allergy = allergyLine(u)
  return lines.map((d) => {
    const m = s.menu.find((x) => x.id === d.itemId)!
    return { id: newId(), itemId: m.id, name: m.name, qty: d.qty, price: m.price + d.extra, mods: d.mods, note: d.note, course: d.course, state: held || d.course > 1 ? 'held' : 'sent', origin: { kind: 'guest', device }, at, allergy }
  })
}

export const draftTotal = (s: State, lines: DraftLine[]) => lines.reduce((a, l) => a + ((s.menu.find((m) => m.id === l.itemId)?.price ?? 0) + l.extra) * l.qty, 0)

export const linkFor = (s: State, device: string, tableId: string) => {
  const t = s.tables.find((x) => x.id === tableId)
  const l = s.guestLinks.find((x) => x.device === device && x.tableId === tableId)
  return { table: t, link: l, joined: !!(t?.tabId && l?.tabId === t.tabId), blocked: !!l?.blocked }
}

export function joinTable(device: string, tableId: string, entered: string): Result {
  const s = getState()
  const t = s.tables.find((x) => x.id === tableId)
  if (!t) return { ok: false, msg: 'This QR code does not match a table. Ask a waiter for help.' }
  const l = s.guestLinks.find((x) => x.device === device && x.tableId === tableId)
  if (l?.blocked) return { ok: false, msg: 'Too many wrong codes. A waiter is on the way to help.' }
  if (!t.tabId || !t.code) return { ok: false, msg: 'This table is not open yet. A waiter opens it when you sit down.' }
  if (entered.trim() === t.code) {
    act((d) => {
      d.guestLinks = d.guestLinks.filter((x) => !(x.device === device && x.tableId === tableId))
      d.guestLinks.push({ device, tableId, tabId: t.tabId, attempts: 0, at: nowIso() })
    })
    return { ok: true, msg: `Joined table ${t.label}.` }
  }
  let blocked = false
  act((d) => {
    let link = d.guestLinks.find((x) => x.device === device && x.tableId === tableId)
    if (!link) {
      link = { device, tableId, attempts: 0, at: nowIso() }
      d.guestLinks.push(link)
    }
    link.attempts += 1
    if (link.attempts >= d.settings.attemptLimit) {
      link.blocked = true
      blocked = true
      staffNotice(d, 'request', `Table ${t.label} blocked a phone`, `A phone entered ${link.attempts} wrong codes at table ${t.label}. Check on the table.`, '/floor')
      const table = d.tables.find((x) => x.id === tableId)!
      table.request = { kind: 'waiter', at: nowIso() }
    }
  })
  const left = s.settings.attemptLimit - (l?.attempts ?? 0) - 1
  return blocked ? { ok: false, msg: 'Too many wrong codes. A waiter is on the way to help.' } : { ok: false, msg: `That code does not match. ${left} ${left === 1 ? 'try' : 'tries'} left.` }
}

export function tableOrder(device: string, tableId: string, lines: DraftLine[]): Result {
  const s = getState()
  const { table, joined } = linkFor(s, device, tableId)
  if (!table || !joined) return { ok: false, msg: 'Enter the table code first. Your waiter can show it to you.' }
  const unavailable = lines.map((l) => s.menu.find((m) => m.id === l.itemId)).filter((m) => !m?.available)
  if (unavailable.length) return { ok: false, msg: `${unavailable.map((m) => m?.name ?? 'An item').join(', ')} just sold out. Remove it to send the order.` }
  const members = currentUser(s) ? [] : lines.map((l) => s.menu.find((m) => m.id === l.itemId)).filter((m) => m?.memberOnly)
  if (members.length) return { ok: false, msg: `${members.map((m) => m!.name).join(', ')} is for members. Sign in with your email to order it.` }
  act((d) => {
    const u = currentUser(d)
    const t = d.tables.find((x) => x.id === tableId)!
    const tab = d.tabs.find((x) => x.id === t.tabId)!
    tab.lines.push(...buildLines(d, lines, u ? `${u.name.split(' ')[0]}'s phone` : device.startsWith('user:') ? 'Puzzles app' : 'Guest phone', u))
    if (u && !tab.userId) tab.userId = u.id
    if (tab.status === 'requested') tab.status = 'open'
    t.state = 'ordered'
  })
  const n = lines.reduce((a, l) => a + l.qty, 0)
  return { ok: true, msg: `${n} ${n === 1 ? 'item' : 'items'} sent to the kitchen.` }
}

export function guestAsk(tableId: string, kind: GuestRequestKind) {
  act((s) => {
    const t = s.tables.find((x) => x.id === tableId)
    if (!t) return
    t.request = { kind, at: nowIso() }
    if (kind === 'bill') {
      const tab = s.tabs.find((x) => x.id === t.tabId)
      if (tab && tab.status === 'open') tab.status = 'requested'
      t.state = 'bill_requested'
    }
  })
}

export const tableAllergy = (s: State, tableId: string) => {
  const t = s.tables.find((x) => x.id === tableId)
  const tab = t?.tabId ? s.tabs.find((x) => x.id === t.tabId) : undefined
  const all = [...new Set((tab?.lines ?? []).filter((l) => l.allergy && l.state !== 'voided').flatMap((l) => l.allergy!.replace(/^Allergy: /, '').split(', ')))]
  return all.length ? `Allergy: ${all.join(', ')}` : undefined
}
export const receiptFor = (s: State, tabId: string, key: string) => {
  const t = s.tabs.find((x) => x.id === tabId) ?? s.users.flatMap((u) => u.bills).find((x) => x.id === tabId)
  return t && t.receiptKey === key && t.closedAt && Date.now() - new Date(t.closedAt).getTime() < 30 * DAY ? t : undefined
}

export function pickupOrder(lines: DraftLine[], pickupAt: string): Result {
  const s = getState()
  const u = currentUser(s)
  if (!u) return { ok: false, msg: 'Sign in to order ahead.' }
  const total = draftTotal(s, lines)
  if (unpaidAhead(s, u) + total > s.settings.orderAheadCap) return { ok: false, msg: `Unpaid pickup orders are capped at ${money(s, s.settings.orderAheadCap)}. Collect and pay for your current order first.` }
  const soon = new Date(pickupAt).getTime() - Date.now() < 30 * 60_000
  let no = 0
  act((d) => {
    const me = currentUser(d)!
    const tab: Tab = { id: newId(), no: d.nextOrderNo++, kind: 'bill', channel: 'takeaway', guests: 1, name: me.name, openedAt: nowIso(), lines: buildLines(d, lines, 'Puzzles app', me, !soon), payments: [], status: 'open', createdBy: 'App', userId: me.id, pickupAt }
    d.tabs.push(tab)
    no = tab.no
  })
  return { ok: true, msg: `Order #${no} placed. Pay when you collect it.` }
}

export function redeemReward(id: string): Result {
  const s = getState()
  const u = currentUser(s)
  const r = s.loyalty.rewards.find((x) => x.id === id)
  if (!u || !r) return { ok: false, msg: 'That reward is not available.' }
  if (u.points < r.points) return { ok: false, msg: `You need ${r.points - u.points} more points for this.` }
  act((d) => {
    const me = currentUser(d)!
    addPoints(me, -r.points, `Redeemed: ${r.name.toLowerCase()}`)
    addOffer(me, { title: r.name, body: 'Show this code when you pay. It works once.', code: code('RW'), kind: r.kind, value: r.value, itemId: rewardItem(d, r)?.id, source: 'reward', expiresAt: new Date(Date.now() + 30 * DAY).toISOString() })
  })
  return { ok: true, msg: `${r.name} is in your offers.` }
}

export function claimBill(tabId: string, email: string): Result {
  const { user } = userSignIn(email)
  const s = getState()
  const tab = s.tabs.find((x) => x.id === tabId)
  if (!tab || tab.status !== 'paid') return { ok: false, msg: 'This bill is not paid yet. Points arrive once it is.' }
  if (tab.userId && tab.userId !== user.id) return { ok: false, msg: 'Someone at your table already collected the points for this bill.' }
  if (tab.pointsPosted !== undefined && tab.userId === user.id) return { ok: true, msg: 'These points are already yours.' }
  if (Date.now() - new Date(tab.closedAt!).getTime() > CLAIM_DAYS * DAY) return { ok: false, msg: `Points can be collected for ${CLAIM_DAYS} days after a visit. This bill is older.` }
  let pts = 0
  act((d) => {
    const t = d.tabs.find((x) => x.id === tabId)!
    t.userId = user.id
    creditUser(d, t)
    pts = t.pointsPosted ?? 0
  })
  return { ok: true, msg: `${pts} points collected.` }
}

export function bookTable(input: { at: string; party: number; seating: Seating; occasion?: string; note?: string; specialId?: string }): Result {
  const s = getState()
  const u = currentUser(s)
  if (!u) return { ok: false, msg: 'Sign in to book a table.' }
  if (new Date(input.at).getTime() < Date.now()) return { ok: false, msg: 'Pick a time later than now.' }
  if (input.specialId) {
    const sp = s.specials.find((x) => x.id === input.specialId)
    const taken = s.bookings.filter((b) => b.specialId === input.specialId && b.status !== 'cancelled').reduce((a, b) => a + b.party, 0)
    if (sp && taken + input.party > sp.seats) return { ok: false, msg: `Only ${Math.max(sp.seats - taken, 0)} seats are left for ${sp.title}.` }
  }
  act((d) => {
    const me = currentUser(d)!
    const notes = [input.occasion, input.seating !== 'any' ? SEATING[input.seating] : '', input.note].filter(Boolean).join('. ')
    d.bookings.push({ id: newId(), name: me.name, email: me.email, party: input.party, at: input.at, status: 'requested', note: notes || undefined, userId: me.id, seating: input.seating, occasion: input.occasion, specialId: input.specialId })
  })
  return { ok: true, msg: 'Booking sent. Puzzles confirms it by email.' }
}
export const cancelBooking = (id: string) => {
  act((s) => {
    const b = s.bookings.find((x) => x.id === id)
    if (b) b.status = 'cancelled'
  })
  bookingMail(id)
}
export const setPreorder = (id: string, lines: { itemId: string; qty: number }[]) => act((s) => {
  const b = s.bookings.find((x) => x.id === id)
  if (b) b.preorder = lines
})

export function joinWait(party: number): Result {
  const s = getState()
  const u = currentUser(s)
  if (!u) return { ok: false, msg: 'Sign in to join the waitlist.' }
  if (userWait(s, u)) return { ok: false, msg: 'You are already on the waitlist.' }
  const ahead = s.waitlist.filter((w) => w.status === 'waiting').length
  act((d) => {
    const me = currentUser(d)!
    d.waitlist.push({ id: newId(), name: me.name, party, joinedAt: nowIso(), quoted: 10 + ahead * 8, status: 'waiting', userId: me.id })
  })
  return { ok: true, msg: 'You are on the waitlist. We tell you when your table is ready.' }
}
export const leaveWait = (id: string) => act((s) => {
  const w = s.waitlist.find((x) => x.id === id)
  if (w) w.status = 'left'
})

export function leaveFeedback(input: { rating: number; comment: string; table?: string; billNo?: number; dishes?: Record<string, number> }) {
  act((s) => {
    const u = currentUser(s)
    s.feedback.unshift({ id: newId(), guest: u?.name || 'Guest', rating: input.rating, comment: input.comment, at: nowIso(), table: input.table ?? '', userId: u?.id, billNo: input.billNo, dishes: input.dishes })
    if (u && input.billNo) u.rated.push(input.billNo)
    if (input.rating < s.settings.lowRatingThreshold) staffNotice(s, 'rating', `A ${input.rating}-star rating`, input.comment ? `"${input.comment}"` : `${u?.name || 'A guest'} left ${input.rating} stars.`, '/guests')
  })
}

export function sendGift(email: string, points: number, note: string): Result {
  const s = getState()
  const u = currentUser(s)
  if (!u) return { ok: false, msg: 'Sign in to send a gift.' }
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) return { ok: false, msg: 'Enter an email address like name@example.com.' }
  if (email.trim().toLowerCase() === u.email) return { ok: false, msg: 'Gifts go to someone else. Rewards are for you.' }
  if (points < 50) return { ok: false, msg: 'Gifts start at 50 points.' }
  if (points > u.points) return { ok: false, msg: `You have ${u.points} points to give.` }
  act((d) => {
    const me = currentUser(d)!
    addPoints(me, -points, `Gift to ${email.trim().toLowerCase()}`)
    const friend = findUser(d, email)
    const offer = { title: `A gift from ${me.name.split(' ')[0]}`, body: note || 'Enjoy a meal at Puzzles.', code: code('GF'), kind: 'flat' as const, value: points * 100, source: 'gift' as const, expiresAt: new Date(Date.now() + 90 * DAY).toISOString() }
    if (friend) addOffer(friend, offer)
  })
  return { ok: true, msg: `A ${money(s, points * 100)} voucher is on its way to ${email.trim()}.` }
}

export const markOffersSeen = () => act((s) => {
  const u = currentUser(s)
  u?.offers.forEach((o) => (o.seen = true))
})

export function exportUser(s: State) {
  const u = currentUser(s)
  if (!u) return ''
  return JSON.stringify({ exportedAt: nowIso(), restaurant: s.settings.restaurant, profile: u, bookings: userBookings(s, u), feedback: s.feedback.filter((f) => f.userId === u.id) }, null, 2)
}

export const deleteUser = () => act((s) => {
  const u = currentUser(s)
  if (!u) return
  s.tabs.forEach((t) => {
    if (t.userId === u.id) t.userId = undefined
  })
  s.bookings.forEach((b: Booking) => {
    if (b.userId === u.id) Object.assign(b, { userId: undefined, email: '', name: 'Deleted account' })
  })
  s.feedback.forEach((f) => {
    if (f.userId === u.id) Object.assign(f, { userId: undefined, guest: 'Deleted account' })
  })
  s.users = s.users.filter((x) => x.id !== u.id)
  s.userSession = undefined
})

const since = (iso: string) => (Date.now() - new Date(iso).getTime()) / DAY
const lastVisit = (u: User) => u.bills.find((b) => b.kind === 'bill')?.closedAt
export const optedIn = (u: User) => u.onboarded && (u.emailOffers || u.push.offers)
export const lastCampaign = (u: User) => u.offers.find((o) => o.source === 'campaign')?.at

export const AUDIENCES: Record<AudienceKind, string> = { all: 'Everyone who opted in', recent: 'Visited in the last 30 days', lapsed: 'No visit for 60 days', birthday: 'Birthday this month', tier: 'A tier', diet: 'A diet', likes: 'Likes a category' }

export function audienceLabel(s: State, a: Audience) {
  if (a.kind === 'tier') return `${s.loyalty.tiers.find((t) => t.id === a.ref)?.name ?? 'A'} tier`
  if (a.kind === 'diet') return `${DIETS[a.ref as DinerDiet] ?? 'A'} diet`
  if (a.kind === 'likes') return `Likes ${s.categories.find((c) => c.id === a.ref)?.name.toLowerCase() ?? a.ref}`
  return AUDIENCES[a.kind]
}

export function audienceOf(s: State, a: Audience) {
  const month = String(new Date().getMonth() + 1).padStart(2, '0')
  const match = s.users.filter((u) => {
    if (!optedIn(u)) return false
    const last = lastVisit(u)
    if (a.kind === 'recent') return !!last && since(last) <= 30
    if (a.kind === 'lapsed') return !last || since(last) >= 60
    if (a.kind === 'birthday') return u.birthday?.slice(0, 2) === month
    if (a.kind === 'tier') return tierOf(s, u).tier.id === a.ref
    if (a.kind === 'diet') return u.diet === a.ref
    if (a.kind === 'likes') return !!a.ref && u.likes.includes(a.ref)
    return true
  })
  const capped = match.filter((u) => {
    const c = lastCampaign(u)
    return c && since(c) < CAMPAIGN_GAP_DAYS
  })
  return { reach: match.filter((u) => !capped.includes(u)), capped }
}

export function sendCampaign(input: { title: string; body: string; audience: Audience; kind: OfferKind; value: number; itemId?: string; days: number }, by: string): Result {
  const s = getState()
  if (!input.title.trim()) return { ok: false, msg: 'Give the offer a title.' }
  if (input.kind !== 'item' && input.value <= 0) return { ok: false, msg: 'Set how much the offer takes off.' }
  if (input.kind === 'item' && !input.itemId) return { ok: false, msg: 'Pick the free dish.' }
  const { reach, capped } = audienceOf(s, input.audience)
  if (!reach.length) return { ok: false, msg: capped.length ? `Everyone in this audience got a campaign in the last ${CAMPAIGN_GAP_DAYS} days.` : 'Nobody who opted in matches this audience yet.' }
  const ids = reach.map((u) => u.id)
  const expiresAt = new Date(Date.now() + input.days * DAY).toISOString()
  const offerCode = code('CP')
  act((d) => {
    d.users.filter((u) => ids.includes(u.id)).forEach((u) => addOffer(u, { title: input.title.trim(), body: input.body.trim(), code: offerCode, kind: input.kind, value: input.value, itemId: input.itemId, source: 'campaign', expiresAt }))
    d.campaigns.unshift({ id: newId(), ...input, title: input.title.trim(), body: input.body.trim(), at: nowIso(), by, reached: ids.length, skipped: capped.length })
    d.events.unshift({ id: newId(), at: nowIso(), actor: by, role: 'admin', action: 'campaign.send', target: input.title.trim(), detail: `${ids.length} users`, device: 'Admin' })
  })
  const emails = reach.filter((u) => u.emailOffers).map((u) => u.email)
  if (emails.length) mail({ kind: 'campaign', to: emails, title: input.title.trim(), body: input.body.trim(), code: offerCode, expires: fmtDateLong(expiresAt) }, (r) => (Number(r.sent) < Number(r.total) ? `Offer email sent to ${r.sent} of ${r.total} people. Try again later for the rest.` : `Offer email sent to ${r.sent} ${r.sent === 1 ? 'person' : 'people'}.`))
  return { ok: true, msg: `Sent to ${ids.length} ${ids.length === 1 ? 'user' : 'users'}${capped.length ? `. ${capped.length} skipped by the weekly cap` : ''}.` }
}

export const setLoyalty = (patch: Partial<Loyalty>) => act((s) => {
  Object.assign(s.loyalty, patch)
})

export const findMember = (s: State, q: string) => {
  const k = q.trim().toLowerCase().replace(/^puzzles:member:/, '').replace(/^@/, '')
  if (!k) return undefined
  return s.users.find((u) => u.id === k || u.email === k || u.username.toLowerCase() === k || u.referralCode.toLowerCase() === k)
}

export const liveOffers = (u: User) => u.offers.filter((o) => !o.usedAt && o.expiresAt > nowIso())

export const linkMember = (tabId: string, userId?: string) => act((s) => {
  const t = s.tabs.find((x) => x.id === tabId)
  if (t && t.status !== 'paid') t.userId = userId
})

export function userBonus(userId: string, points: number, reason: string, by: string): Result {
  if (!points) return { ok: false, msg: 'Enter the points to give.' }
  if (!reason.trim()) return { ok: false, msg: 'Add a reason. The user sees it in their history.' }
  act((s) => {
    const u = s.users.find((x) => x.id === userId)
    if (!u) return
    addPoints(u, points, `Bonus from Puzzles: ${reason.trim()}`)
    s.events.unshift({ id: newId(), at: nowIso(), actor: by, role: 'master_admin', action: 'user.bonus', target: u.name || u.email, detail: `${points > 0 ? '+' : ''}${points} points`, reason: reason.trim(), device: 'Admin' })
  })
  return { ok: true, msg: `${points} points given.` }
}

export function offerDiscount(s: State, tab: Tab, o: Offer): { ok: true; bps: number; d: { kind: 'percent'; bps: number } | { kind: 'flat'; amount: number } } | { ok: false; msg: string } {
  const sub = tabTotals(s, tab).subtotal
  if (o.kind === 'percent') return { ok: true, bps: o.value, d: { kind: 'percent', bps: o.value } }
  if (o.kind === 'flat') {
    const amount = Math.min(o.value, sub)
    return { ok: true, bps: Math.round((amount / Math.max(sub, 1)) * 10_000), d: { kind: 'flat', amount } }
  }
  const line = tab.lines.find((l) => l.itemId === o.itemId && l.state !== 'voided')
  const item = s.menu.find((m) => m.id === o.itemId)
  if (!line) return { ok: false, msg: `Add ${item?.name.toLowerCase() ?? 'the free dish'} to the bill first.` }
  return { ok: true, bps: Math.round((line.price / Math.max(sub, 1)) * 10_000), d: { kind: 'flat', amount: line.price } }
}

export const upsertSpecial = (sp: Special) => act((s) => {
  const i = s.specials.findIndex((x) => x.id === sp.id)
  if (i >= 0) s.specials[i] = sp
  else s.specials.push(sp)
  s.specials.sort((a, b) => a.at.localeCompare(b.at))
})
export const deleteSpecial = (id: string) => act((s) => {
  s.specials = s.specials.filter((x) => x.id !== id)
})
export const offerValue = (s: State, o: { kind: OfferKind; value: number; itemId?: string }) => (o.kind === 'percent' ? `${o.value / 100}% off` : o.kind === 'flat' ? `${money(s, o.value)} off` : `Free ${s.menu.find((m) => m.id === o.itemId)?.name.toLowerCase() ?? 'dish'}`)

export function grantBirthdays(s: State) {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const year = String(now.getFullYear())
  const dhau = s.menu.find((m) => m.name === 'Juju dhau')
  for (const u of s.users) {
    if (!u.onboarded || u.birthday?.slice(0, 2) !== month) continue
    if (u.offers.some((o) => o.source === 'birthday' && o.at.startsWith(year))) continue
    addOffer(u, { title: 'Happy birthday from Puzzles', body: 'A juju dhau on us, any day this month. Show this code when you pay.', code: code('BD'), kind: 'item', value: 0, itemId: dhau?.id, source: 'birthday', expiresAt: new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59).toISOString() })
  }
}
