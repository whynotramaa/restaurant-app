import { useState } from 'react'
import { View } from 'react-native'
import { recordCount, useStore } from '@resto/core'
import { Button, Input, ListCard, Screen, Segmented, Stepper, T, toast } from '@/components'
import { useTheme } from '@/theme'
import { alpha } from '@/lib/hooks'

const clean = (v: string) => v.replace(/[^0-9.]/g, '')

export function CountScreen({ onClose }: { onClose: () => void }) {
  const s = useStore()
  const { c } = useTheme()
  const groups = [...new Set(s.stock.map((i) => i.group))]
  const [group, setGroup] = useState(groups[0] ?? '')
  const [counts, setCounts] = useState<Record<string, string>>({})
  const items = s.stock.filter((i) => i.group === group)
  const entered = Object.entries(counts).filter(([, v]) => v !== '')
  return (
    <Screen
      title="Count stock"
      back="Stock"
      onBack={onClose}
      sub="Enter what is actually on the shelf. The count replaces the expected amount and records the difference."
      footer={
        <View style={{ gap: 10 }}>
          <T v="bodyS" c="ink-muted">{entered.length} items counted</T>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="Cancel" variant="ghost" onPress={onClose} />
            <View style={{ flex: 1 }}>
              <Button
                label="Save count"
                variant="primary"
                size="lg"
                block
                disabled={!entered.length}
                onPress={() => {
                  recordCount(entered.map(([stockId, v]) => ({ stockId, counted: Number(v) })))
                  toast(`Count saved for ${entered.length} items.`)
                  onClose()
                }}
              />
            </View>
          </View>
        </View>
      }
    >
      <Segmented label="Group" value={group} onChange={setGroup} items={groups.map((g) => ({ value: g, label: g }))} />
      <ListCard>
        {items.map((i, k) => {
          const v = counts[i.id]
          const has = v !== undefined && v !== ''
          const diff = has ? +(Number(v) - i.onHand).toFixed(2) : null
          const hot = diff !== null && diff !== 0
          return (
            <View key={i.id} style={{ gap: 12, paddingVertical: 16, borderBottomWidth: k === items.length - 1 ? 0 : 1, borderBottomColor: c.line, backgroundColor: hot ? alpha(diff! < 0 ? c.danger : c.success, 0.08) : 'transparent', marginHorizontal: -8, paddingHorizontal: 8, borderRadius: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                <T v="body" style={{ flex: 1 }}>{i.name}</T>
                {hot ? <T v="numeric" tabular c={diff! < 0 ? 'danger' : 'success'}>{diff! > 0 ? '+' : ''}{diff} {i.unit}</T> : null}
              </View>
              <T v="bodyS" c="ink-muted">Expected {i.onHand} {i.unit}</T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Stepper size="lg" label={`Counted ${i.name}, ${i.unit}`} value={has ? Number(v) : i.onHand} min={0} max={100000} onChange={(n) => setCounts({ ...counts, [i.id]: String(+n.toFixed(2)) })} />
                <View style={{ flex: 1 }}>
                  <Input value={v ?? ''} onChangeText={(t) => setCounts({ ...counts, [i.id]: clean(t) })} placeholder={String(i.onHand)} keyboardType="decimal-pad" inputMode="decimal" accessibilityLabel={`Counted ${i.name}, ${i.unit}`} tall style={{ fontVariant: ['tabular-nums'] }} />
                </View>
                <T v="bodyS" c="ink-muted">{i.unit}</T>
              </View>
            </View>
          )
        })}
      </ListCard>
    </Screen>
  )
}
