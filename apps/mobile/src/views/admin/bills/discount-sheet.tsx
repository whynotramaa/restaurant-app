import { useState } from 'react'
import { View } from 'react-native'
import { applyDiscount, isOwner, tabTotals, toPaisa, useStore } from '@resto/core'
import type { Tab } from '@resto/core'
import { Button, Chip, Field, Input, MoneyInput, Segmented, Sheet, T, toast } from '@/components'
import { useChanged } from '@/lib/hooks'
import { useMoney } from '@/lib/money'

const REASONS = ['Regular guest', 'Birthday', 'Staff meal', 'Slow service', 'Complaint']

export function DiscountSheet({ open, onClose, t }: { open: boolean; onClose: () => void; t: Tab }) {
  const s = useStore()
  const { symbol } = useMoney()
  const [kind, setKind] = useState<'percent' | 'flat'>('percent')
  const [val, setVal] = useState('10')
  const [reason, setReason] = useState('')
  const fresh = useChanged(open)
  if (fresh) {
    if (open) {
      setKind('percent')
      setVal('10')
      setReason('')
    }
  }
  const limit = s.settings.discountLimitBps / 100
  const sub = tabTotals(s, t).subtotal
  const big = kind === 'percent' ? Number(val) > 100 : toPaisa(val || 0) > sub
  const over = kind === 'percent' && Number(val) > limit && !isOwner(s)
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Discount this bill"
      sub={isOwner(s) ? 'As the owner, any discount applies straight away.' : `You can give up to ${limit}% yourself. Above that, the owner approves.`}
      footer={
        <>
          <T v="caption" c="ink-muted">Written to the audit log with your name.</T>
          <Button
            variant="primary"
            block
            label={over ? 'Ask the owner' : 'Apply discount'}
            disabled={!reason || !(Number(val) > 0) || big}
            onPress={() => {
              const r = applyDiscount(t.id, kind === 'percent' ? { kind, bps: Math.round(Number(val) * 100) } : { kind, amount: toPaisa(val) }, reason)
              toast(r.msg, { tone: r.ok || r.requested ? 'success' : 'danger' })
              onClose()
            }}
          />
        </>
      }
    >
      <Segmented label="Discount type" block value={kind} onChange={setKind} items={[{ value: 'percent', label: 'Percent' }, { value: 'flat', label: 'Amount' }]} />
      <Field label={kind === 'percent' ? 'Percent off' : 'Amount off'} help={big ? 'More than the whole bill.' : over ? `Over your ${limit}% limit. This becomes a request.` : undefined}>
        {kind === 'percent' ? <Input value={val} onChangeText={(x) => setVal(x.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" accessibilityLabel="Percent off" /> : <MoneyInput label="Amount off" value={val} onChange={setVal} symbol={symbol} />}
      </Field>
      <Field label="Reason">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {REASONS.map((r) => <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />)}
        </View>
      </Field>
    </Sheet>
  )
}
