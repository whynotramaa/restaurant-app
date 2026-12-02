import { useState } from 'react'
import { addPayable, CATS, methodLabel, money, paidOf, payPayable, symbolFor, toPaisa, toRupees, useStore, type Payable, type PayableCategory } from '@resto/core'
import { Button, Chip, Field, Input, MoneyInput, Select, Segmented, Sheet, toast } from '@/components'
import { Actions, DateInput, inDays, validDate } from './common'
import { useChanged } from '@/lib/hooks'

export function AddPayable({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore()
  const blank = { vendor: '', category: 'utilities' as PayableCategory, description: '', amount: '', due: inDays(7) }
  const [f, setF] = useState(blank)
  const fresh = useChanged(open)
  if (fresh) {
    if (open) setF({ ...blank, due: inDays(7) })
  }
  const vendors = [...new Set(s.payables.map((p) => p.vendor))].filter((v) => v.toLowerCase().includes(f.vendor.toLowerCase()) && v !== f.vendor).slice(0, 5)
  const amt = toPaisa(f.amount || 0)
  const ok = f.vendor.trim() && f.description.trim() && amt > 0 && validDate(f.due)
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Add a bill to pay"
      sub="Rent, a utility bill, salaries or any other expense."
      footer={
        <Button
          block
          variant="primary"
          label="Add bill"
          disabled={!ok}
          onPress={() => {
            addPayable({ vendor: f.vendor.trim(), category: f.category, description: f.description.trim(), amount: amt, dueAt: new Date(`${f.due}T17:00`).toISOString() })
            toast(`${f.vendor.trim()} added to To pay.`)
            onClose()
          }}
        />
      }
    >
      <Field label="Pay to">
        <Input value={f.vendor} onChangeText={(v) => setF({ ...f, vendor: v })} placeholder="Nepal Electricity Authority" autoCapitalize="words" accessibilityLabel="Pay to" />
      </Field>
      {vendors.length > 0 && (
        <Actions>
          {vendors.map((v) => (
            <Chip key={v} label={v} onPress={() => setF({ ...f, vendor: v })} />
          ))}
        </Actions>
      )}
      <Field label="Category">
        <Select label="Category" value={f.category} options={Object.entries(CATS).map(([k, v]) => ({ value: k as PayableCategory, label: v }))} onChange={(v) => setF({ ...f, category: v })} />
      </Field>
      <Field label="Amount">
        <MoneyInput value={f.amount} onChange={(v) => setF({ ...f, amount: v })} symbol={symbolFor(s)} label="Amount" />
      </Field>
      <Field label="What it is for">
        <Input value={f.description} onChangeText={(v) => setF({ ...f, description: v })} placeholder="Electricity, Mangsir" accessibilityLabel="What it is for" />
      </Field>
      <Field label="Due date" error={f.due.length === 10 && !validDate(f.due) ? 'Use the form 2026-12-31.' : undefined}>
        <DateInput value={f.due} onChange={(v) => setF({ ...f, due: v })} label="Due date" />
      </Field>
    </Sheet>
  )
}

export function PaySheet({ p, onClose }: { p: Payable | null; onClose: () => void }) {
  const s = useStore()
  const left = p ? p.amount - paidOf(p) : 0
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<'bank' | 'cash' | 'qr'>('bank')
  const [ref, setRef] = useState('')
  const fresh = useChanged(p?.id)
  if (fresh) {
    if (p) {
      setAmount(String(toRupees(left)))
      setMethod('bank')
      setRef('')
    }
  }
  const amt = toPaisa(amount || 0)
  return (
    <Sheet
      open={!!p}
      onClose={onClose}
      title={p ? `Pay ${p.vendor}` : ''}
      sub={p ? `${p.description}. ${money(s, left)} left of ${money(s, p.amount)}.` : ''}
      footer={
        <Button
          block
          variant="primary"
          label={`Record ${money(s, amt)}`}
          disabled={!(amt > 0 && amt <= left)}
          onPress={() => {
            if (!p) return
            payPayable(p.id, amt, method, ref.trim() || undefined)
            toast(amt >= left ? `${p.vendor} paid in full.` : `${money(s, amt)} paid. ${money(s, left - amt)} left.`)
            onClose()
          }}
        />
      }
    >
      <Segmented label="Paid by" value={method} onChange={setMethod} block items={(['bank', 'cash', 'qr'] as const).map((m) => ({ value: m, label: methodLabel(m) }))} />
      <Field label="Amount" help={amt < left && amt > 0 ? 'A part payment. The rest stays open.' : undefined}>
        <MoneyInput value={amount} onChange={setAmount} symbol={symbolFor(s)} label="Amount" />
      </Field>
      <Field label="Reference" help="Cheque, transfer or receipt number.">
        <Input value={ref} onChangeText={setRef} accessibilityLabel="Reference" />
      </Field>
    </Sheet>
  )
}
