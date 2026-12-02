import { useState } from 'react'
import { closeShift, isOwner, money, symbolFor, toPaisa, useStore } from '@resto/core'
import { Field, Input, MoneyInput, Sheet, SlideAction, T, toast } from '@/components'
import { useChanged } from '@/lib/hooks'

export type CloseResult = { expected: number; counted: number; diff: number }

export function CloseShift({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (r: CloseResult) => void }) {
  const s = useStore()
  const owner = isOwner(s)
  const [counted, setCounted] = useState('')
  const [note, setNote] = useState('')
  const fresh = useChanged(open)
  if (fresh) {
    if (open) {
      setCounted('')
      setNote('')
    }
  }
  const total = toPaisa(counted || 0)
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Count the drawer"
      sub={owner ? 'Count every note and coin. The expected amount shows after you close.' : 'Count every note and coin. The expected amount stays hidden so the count is honest.'}
      footer={
        <>
          <T v="numeric" tabular>Counted {money(s, total)}</T>
          <SlideAction
            label="Slide to close the shift"
            doneLabel="Shift closed"
            disabled={total === 0}
            disabledLabel="Enter the counted cash"
            onCommit={() => {
              const diff = closeShift(total, note.trim() || undefined)
              onDone({ expected: total - diff, counted: total, diff })
              toast(owner ? (diff === 0 ? 'Shift closed. The count matched.' : `Shift closed ${money(s, Math.abs(diff))} ${diff < 0 ? 'short' : 'over'}.`) : 'Shift closed. The owner has the count.', { tone: owner && diff < 0 ? 'danger' : 'success' })
              onClose()
            }}
          />
        </>
      }
    >
      <Field label="Counted cash">
        <MoneyInput value={counted} onChange={setCounted} symbol={symbolFor(s)} autoFocus label="Counted cash" />
      </Field>
      <Field label="Note" help="Optional. Anything the owner should know about the count.">
        <Input value={note} onChangeText={setNote} accessibilityLabel="Note" />
      </Field>
    </Sheet>
  )
}
