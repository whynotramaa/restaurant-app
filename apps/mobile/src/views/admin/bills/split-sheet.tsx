import { useState } from 'react'
import { View } from 'react-native'
import { splitEvenly } from '@resto/domain'
import { tabTotals, toPaisa, useStore } from '@resto/core'
import type { Tab } from '@resto/core'
import { Button, Field, MoneyInput, Press, Segmented, Sheet, Stepper, T } from '@/components'
import { Check } from '@/components/icons'
import { useTheme } from '@/theme'
import { useMoney } from '@/lib/money'
import { useChanged } from '@/lib/hooks'

type Mode = 'one' | 'equal' | 'item' | 'amount'

export function SplitSheet({ open, onClose, t, onPay }: { open: boolean; onClose: () => void; t: Tab; onPay: (paisa: number) => void }) {
  const s = useStore()
  const { c } = useTheme()
  const { m, symbol } = useMoney()
  const tot = tabTotals(s, t)
  const [mode, setMode] = useState<Mode>('equal')
  const [n, setN] = useState(Math.max(2, t.guests))
  const [picked, setPicked] = useState<string[]>([])
  const [amount, setAmount] = useState('')
  const fresh = useChanged(open)
  if (fresh) {
    if (open) {
      setMode('equal')
      setN(Math.max(2, t.guests))
      setPicked([])
      setAmount('')
    }
  }
  const parts = splitEvenly(tot.total, Math.max(1, n))
  const covered = parts.map((_, i) => tot.paid >= parts.slice(0, i + 1).reduce((x, y) => x + y, 0))
  const live = t.lines.filter((l) => l.state !== 'voided')
  const sub = live.filter((l) => picked.includes(l.id)).reduce((a, l) => a + l.price * l.qty, 0)
  const share = Math.min(tot.due, tot.subtotal ? Math.round((tot.total * sub) / tot.subtotal) : 0)
  const amt = Math.min(toPaisa(amount || 0), tot.due)
  const pay = (v: number) => {
    onClose()
    onPay(v)
  }
  return (
    <Sheet open={open} onClose={onClose} title="Split the bill" sub="Shares are rounded so they add up to the exact total. Record each share as its own payment." footer={<Button variant="primary" block label="Close split" onPress={onClose} />}>
      <Segmented label="Split mode" block value={mode} onChange={setMode} items={[{ value: 'one', label: 'One bill' }, { value: 'equal', label: 'Equally' }, { value: 'item', label: 'By item' }, { value: 'amount', label: 'By amount' }]} />
      {mode === 'one' && <T v="bodyS" c="ink-muted">The whole bill is paid in one go. {m(tot.due, true)} is due.</T>}
      {mode === 'equal' && (
        <>
          <Field label="Number of shares">
            <Stepper label="Number of shares" value={n} onChange={setN} min={2} max={20} />
          </Field>
          {parts.map((p, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
              <T v="bodySM" style={{ flex: 1 }}>Share {i + 1}</T>
              <T v="numeric" tabular>{m(p, true)}</T>
              {covered[i] ? <T v="caption" c="success">Paid</T> : <Button size="sm" variant="ghost" label="Record" accessibilityLabel={`Record share ${i + 1}`} disabled={covered.indexOf(false) !== i} onPress={() => pay(Math.min(p, tot.due))} />}
            </View>
          ))}
        </>
      )}
      {mode === 'item' && (
        <>
          {live.map((l) => {
            const on = picked.includes(l.id)
            return (
              <Press key={l.id} scale={0.99} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${l.qty} × ${l.name}`} onPress={() => setPicked((p) => (on ? p.filter((x) => x !== l.id) : [...p, l.id]))} style={{ minHeight: 48, borderRadius: 14, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: on ? c['accent-soft'] : c['surface-2'] }}>
                <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: on ? c['accent-ink'] : c['line-strong'], alignItems: 'center', justifyContent: 'center' }}>{on ? <Check size={14} color={c['accent-ink']} /> : null}</View>
                <T v="bodySM" style={{ flex: 1 }}>{l.qty} × {l.name}</T>
                <T v="bodyS" tabular c="ink-muted">{m(l.price * l.qty)}</T>
              </Press>
            )
          })}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <T v="bodySM" style={{ flex: 1 }}>Share with service charge and discount</T>
            <T v="numeric" tabular>{m(share, true)}</T>
          </View>
          <Button variant="secondary" block label="Record this share" disabled={share <= 0} onPress={() => pay(share)} />
        </>
      )}
      {mode === 'amount' && (
        <>
          <Field label="Amount for this share" help={amt > 0 ? `${m(tot.due - amt, true)} stays open.` : undefined}>
            <MoneyInput label="Amount for this share" value={amount} onChange={setAmount} symbol={symbol} autoFocus />
          </Field>
          <Button variant="secondary" block label="Record this share" disabled={amt <= 0} onPress={() => pay(amt)} />
        </>
      )}
    </Sheet>
  )
}
