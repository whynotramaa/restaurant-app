import { useState } from 'react'
import { View } from 'react-native'
import { space } from '@resto/tokens'
import { logWaste, type StockItem } from '@resto/core'
import { Button, Chip, Field, Input, Select, Sheet, T, toast } from '@/components'

const REASONS = ['Burnt', 'Dropped', 'Expired', 'Spoiled', 'Other']

export function WasteSheet({ open, onClose, stock }: { open: boolean; onClose: () => void; stock: StockItem[] }) {
  const [id, setId] = useState<string>()
  const [qty, setQty] = useState('')
  const [reason, setReason] = useState('Burnt')
  const [text, setText] = useState('')
  const item = stock.find((x) => x.id === id)
  const n = parseFloat(qty)
  const ok = !!item && n > 0 && (reason !== 'Other' || !!text.trim())
  const submit = () => {
    if (!item || !ok) return
    logWaste(item.id, n, reason === 'Other' ? text.trim() : text.trim() ? `${reason}. ${text.trim()}` : reason)
    toast(`${item.name} logged as thrown away.`)
    setId(undefined)
    setQty('')
    setText('')
    setReason('Burnt')
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Thrown away" footer={<Button label="Save" variant="primary" size="lg" block disabled={!ok} onPress={submit} />}>
      <View style={{ gap: space[4] }}>
        <Field label="Stock item">
          <Select label="Stock item" value={id} onChange={setId} options={stock.map((x) => ({ value: x.id, label: x.name, sub: x.unit }))} placeholder="Choose an item" />
        </Field>
        <Field label="Quantity">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
            <View style={{ flex: 1 }}>
              <Input value={qty} onChangeText={(t) => setQty(t.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" inputMode="decimal" placeholder="0" tall />
            </View>
            {item ? <T v="body" c="ink-muted">{item.unit}</T> : null}
          </View>
        </Field>
        <Field label="Reason">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {REASONS.map((r) => (
              <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />
            ))}
          </View>
        </Field>
        <Field label={reason === 'Other' ? 'What happened' : 'Note (optional)'}>
          <Input value={text} onChangeText={setText} placeholder="Add a few words" tall />
        </Field>
      </View>
    </Sheet>
  )
}
