import { useSyncExternalStore } from 'react'
import type { DraftLine } from '@resto/core'

let lines: DraftLine[] = []
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export const cart = {
  get: () => lines,
  add(line: DraftLine) {
    const same = lines.findIndex((l) => l.itemId === line.itemId && l.mods === line.mods && l.note === line.note)
    lines = same >= 0 ? lines.map((l, i) => (i === same ? { ...l, qty: l.qty + line.qty } : l)) : [...lines, line]
    emit()
  },
  setQty(i: number, qty: number) {
    lines = qty <= 0 ? lines.filter((_, k) => k !== i) : lines.map((l, k) => (k === i ? { ...l, qty } : l))
    emit()
  },
  replace(next: DraftLine[]) {
    lines = next
    emit()
  },
  clear() {
    lines = []
    emit()
  },
}

export function useCart() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    cart.get,
  )
}
