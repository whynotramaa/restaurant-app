import { useState } from 'react'
import { collect, methodLabel, money, paidOf, symbolFor, toPaisa, toRupees, upsertCustomer, useStore, type CreditCustomer, type Receivable } from '@resto/core'
import { Button, Field, Input, MoneyInput, Segmented, Sheet, toast } from '@/components'
import { useChanged } from '@/lib/hooks'

export function CollectSheet({ r, onClose }: { r: Receivable | null; onClose: () => void }) {
  const s = useStore()
  const left = r ? r.amount - paidOf(r) : 0
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<'bank' | 'cash' | 'qr'>('bank')
  const [ref, setRef] = useState('')
  const fresh = useChanged(r?.id)
  if (fresh) {
    if (r) {
      setAmount(String(toRupees(left)))
      setMethod('bank')
      setRef('')
    }
  }
  const amt = toPaisa(amount || 0)
  const name = s.customers.find((c) => c.id === r?.customerId)?.name
  return (
    <Sheet
      open={!!r}
      onClose={onClose}
      title={`Collect from ${name ?? ''}`}
      sub={r ? `Bill #${r.billNo}. ${money(s, left)} left of ${money(s, r.amount)}.` : ''}
      footer={
        <Button
          block
          variant="primary"
          label={`Record ${money(s, amt)}`}
          disabled={!(amt > 0 && amt <= left)}
          onPress={() => {
            if (!r) return
            collect(r.id, amt, method, ref.trim() || undefined)
            toast(`${money(s, amt)} collected from ${name}.`)
            onClose()
          }}
        />
      }
    >
      <Segmented label="Received by" value={method} onChange={setMethod} block items={(['bank', 'cash', 'qr'] as const).map((m) => ({ value: m, label: methodLabel(m) }))} />
      <Field label="Amount">
        <MoneyInput value={amount} onChange={setAmount} symbol={symbolFor(s)} label="Amount" />
      </Field>
      <Field label="Reference">
        <Input value={ref} onChangeText={setRef} accessibilityLabel="Reference" />
      </Field>
    </Sheet>
  )
}

export function CustomerSheet({ c, onClose }: { c: CreditCustomer | null; onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState<CreditCustomer | null>(c)
  const [limit, setLimit] = useState('')
  const fresh = useChanged(c?.id)
  if (fresh) {
    setF(c)
    setLimit(c ? String(toRupees(c.limit)) : '')
  }
  const isNew = c && !s.customers.some((x) => x.id === c.id)
  const ok = f && f.name.trim() && /\S+@\S+\.\S+/.test(f.email) && toPaisa(limit || 0) > 0
  return (
    <Sheet
      open={!!c}
      onClose={onClose}
      title={isNew ? 'Add a credit customer' : `Edit ${c?.name ?? ''}`}
      sub="Credit customers can settle bills later. Statements go to this email."
      footer={
        <Button
          block
          variant="primary"
          label="Save customer"
          disabled={!ok}
          onPress={() => {
            if (!f) return
            upsertCustomer({ ...f, name: f.name.trim(), limit: toPaisa(limit) })
            toast(`${f.name.trim()} saved.`)
            onClose()
          }}
        />
      }
    >
      {f && (
        <>
          <Field label="Name">
            <Input value={f.name} onChangeText={(v) => setF({ ...f, name: v })} autoCapitalize="words" accessibilityLabel="Name" />
          </Field>
          <Field label="Contact person">
            <Input value={f.contact} onChangeText={(v) => setF({ ...f, contact: v })} autoCapitalize="words" accessibilityLabel="Contact person" />
          </Field>
          <Field label="Phone">
            <Input value={f.phone} onChangeText={(v) => setF({ ...f, phone: v })} keyboardType="phone-pad" accessibilityLabel="Phone" />
          </Field>
          <Field label="Email for statements">
            <Input value={f.email} onChangeText={(v) => setF({ ...f, email: v })} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} accessibilityLabel="Email for statements" />
          </Field>
          <Field label="Credit limit">
            <MoneyInput value={limit} onChange={setLimit} symbol={symbolFor(s)} label="Credit limit" />
          </Field>
        </>
      )}
    </Sheet>
  )
}
