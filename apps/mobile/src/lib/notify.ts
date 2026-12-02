import { useEffect, useRef } from 'react'
import { AppState, Linking, Platform } from 'react-native'
import * as Notifications from 'expo-notifications'
import { AndroidImportance } from 'expo-notifications'
import { router } from 'expo-router'
import { currentUser, decideApproval, getState, lowStock, me, readyToDeliver, useStore, type State, type User } from '@resto/core'
import { viewsFor } from './session'
import { toast } from '@/components/overlay'

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
})

const APPROVAL = 'approval'

type Snap = { tickets: Set<string>; cancels: Set<string>; ready: Set<string>; requests: Set<string>; approvals: Set<string>; cash: Set<string>; low: Set<string> }

function snap(s: State): Snap {
  const lines = s.tabs.flatMap((t) => t.lines.map((l) => ({ t, l })))
  return {
    tickets: new Set(lines.filter(({ l }) => l.state === 'sent').map(({ l }) => l.id)),
    cancels: new Set(lines.filter(({ l }) => l.alert && !l.alert.acked).map(({ l }) => l.id)),
    ready: new Set(readyToDeliver(s).map((r) => r.line.id)),
    requests: new Set(s.tables.filter((t) => t.request && !t.request.acked).map((t) => `${t.id}:${t.request!.at}`)),
    approvals: new Set(s.approvals.filter((a) => a.status === 'pending').map((a) => a.id)),
    cash: new Set(s.notices.filter((n) => n.kind === 'cash').map((n) => n.id)),
    low: new Set(lowStock(s).map((i) => i.id)),
  }
}

const added = (a: Set<string>, b: Set<string>) => [...b].filter((x) => !a.has(x))

type UserSnap = { ready: Set<string>; called: Set<string>; confirmed: Set<string>; points: Set<string>; offers: Set<string> }

function userSnap(s: State, u: User): UserSnap {
  const tabs = s.tabs.filter((t) => t.userId === u.id)
  return {
    ready: new Set(tabs.flatMap((t) => t.lines.filter((l) => l.state === 'ready').map((l) => l.id))),
    called: new Set(s.waitlist.filter((w) => w.userId === u.id && w.status === 'notified').map((w) => w.id)),
    confirmed: new Set(s.bookings.filter((b) => b.userId === u.id && b.status === 'confirmed').map((b) => b.id)),
    points: new Set(u.ledger.filter((e) => e.points > 0).map((e) => e.id)),
    offers: new Set(u.offers.map((o) => o.id)),
  }
}

const CHANNEL = 'default'

export async function askPermission() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Puzzles', importance: AndroidImportance.HIGH }).catch(() => {})
  }
  const cur = await Notifications.getPermissionsAsync()
  if (cur.granted) return true
  if (!cur.canAskAgain) return false
  const r = await Notifications.requestPermissionsAsync()
  return r.granted
}

export async function pushAllowed() {
  if (await askPermission().catch(() => false)) return true
  toast('Notifications are off for Puzzles in your phone settings.', { tone: 'danger', action: 'Open settings', onAction: () => Linking.openSettings().catch(() => {}) })
  return false
}

function send(title: string, body: string, data: Record<string, string> = {}, category?: string) {
  Notifications.scheduleNotificationAsync({ content: { title, body, data, categoryIdentifier: category }, trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null }).catch(() => {})
}

function handle(r: Notifications.NotificationResponse, staff: boolean) {
  const data = (r.notification.request.content.data ?? {}) as Record<string, string>
  if (staff && data.approval && (r.actionIdentifier === 'approve' || r.actionIdentifier === 'reject')) {
    decideApproval(data.approval, r.actionIdentifier === 'approve', 'Decided from a notification')
    return
  }
  if (data.href) router.push(data.href as never)
}

export function useNotifications() {
  const s = useStore()
  const prev = useRef<Snap | null>(null)
  const prevUser = useRef<UserSnap | null>(null)
  const person = me(s)
  const user = currentUser(s)
  const pid = person?.id
  const uid = user?.id
  const signed = !!(pid || uid)
  useEffect(() => {
    if (!pid) return
    askPermission().catch(() => {})
    if (Platform.OS !== 'web') {
      Notifications.setNotificationCategoryAsync(APPROVAL, [
        { identifier: 'approve', buttonTitle: 'Approve', options: { opensAppToForeground: false } },
        { identifier: 'reject', buttonTitle: 'Reject', options: { opensAppToForeground: false, isDestructive: true } },
      ]).catch(() => {})
    }
  }, [pid])
  useEffect(() => {
    if (!signed) return
    const staff = !!pid
    const cold = Notifications.getLastNotificationResponse()
    if (cold) {
      Notifications.clearLastNotificationResponse()
      setTimeout(() => handle(cold, staff), 0)
    }
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      Notifications.clearLastNotificationResponse()
      handle(r, staff)
    })
    return () => sub.remove()
  }, [signed, pid])
  useEffect(() => {
    if (!user) {
      prevUser.current = null
      return
    }
    const next = userSnap(s, user)
    const was = prevUser.current
    prevUser.current = next
    if (!was || AppState.currentState === 'active') return
    if (user.push.orders && added(was.ready, next.ready).length) send('Your food is ready', 'Collect it at the counter, or it is on its way to your table.', { href: '/user/orders' })
    if (user.push.bookings && added(was.called, next.called).length) send('Your table is ready', 'Come to the host stand now.', { href: '/user/visit' })
    if (user.push.bookings && added(was.confirmed, next.confirmed).length) send('Booking confirmed', 'See you soon at Puzzles.', { href: '/user/visit' })
    if (user.push.offers) {
      const pts = added(was.points, next.points).map((id) => user.ledger.find((e) => e.id === id)?.points ?? 0).reduce((a, b) => a + b, 0)
      if (pts) send(`+${pts} points`, `You now have ${user.points} points.`, { href: '/user/rewards' })
      if (added(was.offers, next.offers).length) send('A new offer', 'Open your offers to see it.', { href: '/user/offers' })
    }
  }, [s, user])
  useEffect(() => {
    const next = snap(s)
    const was = prev.current
    prev.current = next
    if (!was || !person || AppState.currentState === 'active') return
    const views = viewsFor(person.roles)
    const owner = person.roles.includes('master_admin')
    if (views.includes('kitchen')) {
      const n = added(was.tickets, next.tickets).length
      if (n) send('New ticket', `${n} new ${n === 1 ? 'item' : 'items'} for the kitchen.`, { href: '/kitchen' })
      if (added(was.cancels, next.cancels).length) send('Item cancelled', 'An item on a ticket was cancelled. Open the kitchen view to acknowledge it.', { href: '/kitchen' })
    }
    if (views.includes('waiter')) {
      const n = added(was.ready, next.ready).length
      if (n) send('Food is ready', `${n} ${n === 1 ? 'dish is' : 'dishes are'} ready to deliver.`, { href: '/waiter' })
      if (added(was.requests, next.requests).length) send('Guest request', 'A table is asking for something.', { href: '/waiter/requests' })
    }
    if (views.includes('admin')) {
      for (const id of added(was.approvals, next.approvals)) {
        const a = getState().approvals.find((x) => x.id === id)
        if (a) send('Approval needed', `${a.by}: ${a.title}`, { href: '/admin/approvals', approval: id }, owner ? APPROVAL : undefined)
      }
      if (added(was.cash, next.cash).length) send('Cash difference', 'A cash shift closed with a difference.', { href: '/admin/cash' })
      if (added(was.low, next.low).length) send('Stock running low', 'An item fell below its minimum.', { href: '/admin/stock' })
    }
  }, [s, person])
}
