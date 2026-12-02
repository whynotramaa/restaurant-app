import { useMemo, useSyncExternalStore } from 'react'
import { currentUser, me, useStore, type Person, type Role, type State, type User } from '@resto/core'
import { prefs } from './storage'

export type View = 'kitchen' | 'waiter' | 'admin'

export const viewLabel: Record<View, string> = { kitchen: 'Kitchen', waiter: 'Waiter', admin: 'Admin' }

export function viewsFor(roles: readonly Role[]): View[] {
  const out: View[] = []
  if (roles.includes('kitchen_admin')) out.push('kitchen')
  if (roles.includes('waiter')) out.push('waiter')
  if (roles.includes('admin') || roles.includes('master_admin')) out.push('admin')
  return out
}

const listeners = new Set<() => void>()
const read = () => prefs.get('view') as View | undefined

export function setView(v: View) {
  prefs.set('view', v)
  listeners.forEach((l) => l())
}

export function useView() {
  return useSyncExternalStore((l) => {
    listeners.add(l)
    return () => listeners.delete(l)
  }, read)
}

export function useMe(): { s: State; person?: Person; views: View[]; view?: View; owner: boolean } {
  const s = useStore()
  const person = me(s)
  const saved = useView()
  return useMemo(() => {
    const views = person && person.status !== 'revoked' ? viewsFor(person.roles) : []
    const view = saved && views.includes(saved) ? saved : views.length === 1 ? views[0] : undefined
    return { s, person, views, view, owner: !!person?.roles.includes('master_admin') }
  }, [s, person, saved])
}

export const pathFor = (v: View) => (v === 'kitchen' ? '/kitchen' : v === 'waiter' ? '/waiter' : '/admin') as '/kitchen' | '/waiter' | '/admin'

export function useUser(): { s: State; user?: User } {
  const s = useStore()
  return { s, user: currentUser(s) }
}

export const userDevice = (u: User) => `user:${u.id}`
export const savedTable = () => prefs.get('table')
export const saveTable = (id: string) => prefs.set('table', id)
