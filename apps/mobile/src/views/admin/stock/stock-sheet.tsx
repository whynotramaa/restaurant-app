import { useState } from 'react'
import { View } from 'react-native'
import { Trash2 } from '@/components/icons'
import { symbolFor, toPaisa, toRupees, upsertStock, useStore, type StockItem } from '@resto/core'
import { Button, Chip, Field, Input, MoneyInput, Select, Sheet, toast } from '@/components'
import { useChanged } from '@/lib/hooks'

const num = (v: string) => Math.max(0, Number(v) || 0)
const dec = (v: string) => v.replace(/[^0-9.]/g, '')

export function StockSheet({ item, onClose, onDelete }: { item: StockItem | null; onClose: () => void; onDelete: (i: StockItem) => void }) {
  const s = useStore()
  const [f, setF] = useState<StockItem | null>(item)
  const [cost, setCost] = useState('')
  const [on, setOn] = useState('')
  const [min, setMin] = useState('')
  const [par, setPar] = useState('')
  const fresh = useChanged(item)
  if (fresh) {
    setF(item)
    setCost(item && item.cost ? String(toRupees(item.cost)) : '')
    setOn(item ? String(item.onHand) : '')
    setMin(item ? String(item.min) : '')
    setPar(item ? String(item.par) : '')
  }
  const isNew = !!item && !s.stock.some((x) => x.id === item.id)
  const groups = [...new Set(s.stock.map((i) => i.group))]
  const valid = !!f && f.name.trim().length > 0 && f.group.trim().length > 0 && f.unit.trim().length > 0
  return (
    <Sheet
      open={!!item}
      onClose={onClose}
      title={isNew ? 'Add a stock item' : `Edit ${item?.name}`}
      footer={
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Button label="Cancel" variant="ghost" block onPress={onClose} /></View>
            <View style={{ flex: 1 }}>
              <Button
                label="Save item"
                variant="primary"
                block
                disabled={!valid}
                onPress={() => {
                  if (!f) return
                  upsertStock({ ...f, name: f.name.trim(), group: f.group.trim(), unit: f.unit.trim(), onHand: num(on), min: num(min), par: num(par), cost: toPaisa(cost || 0) })
                  toast(`${f.name.trim()} saved.`)
                  onClose()
                }}
              />
            </View>
          </View>
          {!isNew && item ? <Button label="Remove item" variant="danger" icon={(p) => <Trash2 {...p} />} block onPress={() => onDelete(item)} /> : null}
        </View>
      }
    >
      {f && (
        <>
          <Field label="Name"><Input value={f.name} onChangeText={(v) => setF({ ...f, name: v })} placeholder="Chicken, boneless" accessibilityLabel="Name" /></Field>
          <Field label="Group">
            <View style={{ gap: 8 }}>
              <Input value={f.group} onChangeText={(v) => setF({ ...f, group: v })} accessibilityLabel="Group" />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {groups.map((g) => <Chip key={g} label={g} selected={f.group === g} onPress={() => setF({ ...f, group: g })} />)}
              </View>
            </View>
          </Field>
          <Field label="Counted in" help="kg, L, pcs, bottle, tin"><Input value={f.unit} onChangeText={(v) => setF({ ...f, unit: v })} accessibilityLabel="Counted in" /></Field>
          <Field label="On hand"><Input value={on} onChangeText={(v) => setOn(dec(v))} keyboardType="decimal-pad" inputMode="decimal" accessibilityLabel="On hand" /></Field>
          <Field label="Cost per unit"><MoneyInput label="Cost per unit" value={cost} onChange={setCost} symbol={symbolFor(s)} /></Field>
          <Field label="Minimum" help="Below this, it shows as running low."><Input value={min} onChangeText={(v) => setMin(dec(v))} keyboardType="decimal-pad" inputMode="decimal" accessibilityLabel="Minimum" /></Field>
          <Field label="Par level" help="What a full shelf holds. Orders top up to this."><Input value={par} onChangeText={(v) => setPar(dec(v))} keyboardType="decimal-pad" inputMode="decimal" accessibilityLabel="Par level" /></Field>
          <Field label="Supplier">
            <Select label="Supplier" value={f.supplierId} onChange={(v) => setF({ ...f, supplierId: v })} options={s.suppliers.map((x) => ({ value: x.id, label: x.name }))} />
          </Field>
        </>
      )}
    </Sheet>
  )
}
