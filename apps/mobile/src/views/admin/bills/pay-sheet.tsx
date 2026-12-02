import { useState } from 'react'
import { View } from 'react-native'
import { methodLabel, recordPayment, tabTotals, toPaisa, toRupees, useStore } from '@resto/core'
import type { PayMethod, Tab } from '@resto/core'
import { Banner, Button, Chip, Field, Input, MoneyInput, Select, Sheet, SlideAction, toast } from '@/components'
import { useChanged } from '@/lib/hooks'
import { useMoney } from '@/lib/money'

const METHODS: { id: PayMethod; label: string }[] = [
  { id: 'cash', label: 'Cash' },
  { id: 'qr', label: 'QR' },
  { id: 'card', label: 'Card' },
  { id: 'credit', label: 'Credit account' },
]

export function PaySheet({ open, onClose, t, preset }: { open: boolean; onClose: () => void; t: Tab; preset?: number }) {
  const s = useStore()
  const { m, symbol } = useMoney()
  const tot = tabTotals(s, t)
  const [method, setMethod] = useState<PayMethod>('cash')
  const [amount, setAmount] = useState('')
  const [tendered, setTendered] = useState('')
  const [ref, setRef] = useState('')
  const [customer, setCustomer] = useState('')
  const fresh = useChanged(open)
  if (fresh && open) {
    setMethod('cash')
    setAmount(String(toRupees(preset ?? tot.due)))
    setTendered('')
    setRef('')
    setCustomer('')
  }
  const amt = toPaisa(amount || 0)
  const change = toPaisa(tendered || 0) - amt
  const shift = s.shifts.find((x) => !x.closedAt)
  const valid = amt > 0 && amt <= tot.due && (method !== 'credit' || !!customer) && (method !== 'cash' || !!shift)
  const record = () => {
    recordPayment(t.id, method, amt, ref || undefined, customer || undefined)
    toast(amt >= tot.due ? `Bill paid by ${methodLabel(method).toLowerCase()}.` : `${m(amt)} recorded. ${m(tot.due - amt)} left.`)
    onClose()
  }
  const full = amt >= tot.due
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Take ${m(tot.due)}`}
      sub={t.tableLabel ? `Table ${t.tableLabel}` : t.name}
      footer={valid && full ? <SlideAction label={`Slide to record ${m(amt)}`} doneLabel="Payment recorded" onCommit={record} /> : <Button variant="primary" block size="lg" label="Record payment" disabled={!valid} onPress={record} />}
    >
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {METHODS.map((x) => <Chip key={x.id} label={x.label} selected={method === x.id} onPress={() => setMethod(x.id)} />)}
      </View>
      <Field label="Amount" help={amt < tot.due && amt > 0 ? `${m(tot.due - amt)} stays open for another payment.` : amt > tot.due ? 'More than the amount due.' : undefined}>
        <MoneyInput label="Amount" value={amount} onChange={setAmount} symbol={symbol} />
      </Field>
      {method === 'cash' &&
        (shift ? (
          <Field label="Cash handed over" help={tendered && change >= 0 ? `Give back ${m(change, true)}.` : 'Optional. Shows the change to give.'}>
            <MoneyInput label="Cash handed over" value={tendered} onChange={setTendered} symbol={symbol} />
          </Field>
        ) : (
          <Banner tone="danger" body="No cash shift is open. Open one on the Cash shift page before taking cash." />
        ))}
      {(method === 'qr' || method === 'card') && (
        <Field label={method === 'qr' ? 'QR reference' : 'Card last four digits'} help={method === 'qr' ? 'Record QR only after the guest shows the paid screen.' : undefined}>
          <Input value={ref} onChangeText={setRef} accessibilityLabel={method === 'qr' ? 'QR reference' : 'Card last four digits'} />
        </Field>
      )}
      {method === 'credit' && (
        <Field label="Credit customer" help="The amount moves to To collect for this customer.">
          <Select label="Credit customer" value={customer} placeholder="Choose a customer" onChange={setCustomer} options={s.customers.map((c) => ({ value: c.id, label: c.name }))} />
        </Field>
      )}
    </Sheet>
  )
}
