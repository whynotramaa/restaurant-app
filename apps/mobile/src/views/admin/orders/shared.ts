import type { LineState, Tab } from '@resto/core'

export const LINE: Record<LineState, { word: string; token: string; next?: string }> = {
  held: { word: 'Held', token: 'ink-faint', next: 'Send now' },
  sent: { word: 'Sent', token: 'pop-sky', next: 'Start' },
  preparing: { word: 'Cooking', token: 'accent', next: 'Ready' },
  ready: { word: 'Ready', token: 'pop-mint', next: 'Served' },
  served: { word: 'Served', token: 'success' },
  voided: { word: 'Removed', token: 'danger' },
}

export type Stage = 'new' | 'cooking' | 'ready' | 'served'

export function stage(t: Tab): Stage {
  const live = t.lines.filter((l) => l.state !== 'voided' && l.state !== 'held')
  if (live.some((l) => l.state === 'ready')) return 'ready'
  if (live.some((l) => l.state === 'preparing')) return 'cooking'
  if (live.some((l) => l.state === 'sent')) return 'new'
  return 'served'
}

export const REASONS_VOID = ['Guest changed their mind', 'Entered twice', 'Wrong item', 'Out of stock', 'Quality issue']
