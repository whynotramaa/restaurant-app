import { useState } from 'react'
import { View } from 'react-native'
import { logWaste, useStore } from '@resto/core'
import { Button, Chip, Field, Input, Select, Sheet, T, toast } from '@/components'
import { useChanged } from '@/lib/hooks'

const WASTE = ['Spoiled', 'Past date', 'Dropped', 'Overproduction', 'Burnt', 'Broken bottle', 'Returned by guest']

export function WasteSheet({ stockId, onClose }: { stockId: string | null; onClose: () => void }) {
  const s = useStore()
  const [id, setId] = useState('')
  const [qty, setQty] = useState('')
  const [chip, setChip] = useState('')
  const [text, setText] = useState('')
  const fresh = useChanged(stockId)
  if (fresh) {
    if (stockId !== null) {
      setId(stockId || s.stock[0]?.id || '')
      setQty('')
      setChip('')
      setText('')
    }
  }
  const item = s.stock.find((i) => i.id === id)
  const reason = text.trim() || chip
  const valid = !!item && !!reason && Number(qty) > 0 && Number(qty) <= item.onHand
  return (
    <Sheet
      open={stockId !== null}
      onClose={onClose}
      title="Log thrown away"
      sub="Stock goes down and the cost shows in reports."
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Button label="Cancel" variant="ghost" block onPress={onClose} /></View>
          <View style={{ flex: 1 }}>
            <Button
              label="Save"
              variant="primary"
              block
              disabled={!valid}
              onPress={() => {
                logWaste(id, Number(qty), reason)
                toast(`${qty} ${item?.unit} of ${item?.name} logged as thrown away.`)
                onClose()
              }}
            />
          </View>
        </View>
      }
    >
      <Field label="Item"><Select label="Item" value={id} onChange={setId} options={s.stock.map((i) => ({ value: i.id, label: i.name }))} /></Field>
      <Field label={`Quantity${item ? `, ${item.unit}` : ''}`} help={item ? `${item.onHand} ${item.unit} on hand.` : undefined} error={item && Number(qty) > item.onHand ? `Only ${item.onHand} ${item.unit} on hand. Count the shelf if that is wrong.` : undefined}>
        <Input value={qty} onChangeText={(v) => setQty(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" inputMode="decimal" accessibilityLabel="Quantity" />
      </Field>
      <Field label="Reason">
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {WASTE.map((r) => <Chip key={r} label={r} selected={chip === r && !text.trim()} onPress={() => { setChip(r); setText('') }} />)}
          </View>
          <Input value={text} onChangeText={setText} placeholder="Or write your own reason" accessibilityLabel="Other reason" />
          {text.trim() ? <T v="caption" c="ink-muted">The written reason is used instead of the chip.</T> : null}
        </View>
      </Field>
    </Sheet>
  )
}
