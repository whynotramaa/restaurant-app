import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { Trash2 } from '@/components/icons'
import { ALLERGENS, ART, AVOIDS, symbolFor, toPaisa, toRupees, upsertItem, useStore, type Allergen, type Art as ArtName, type MenuItem } from '@resto/core'
import { useTheme } from '@/theme'
import { Button, Chip, Field, Input, MoneyInput, Press, Segmented, Select, Sheet, Stepper, Switch, T, toast } from '@/components'
import { useChanged } from '@/lib/hooks'
import { CheckRow } from './check-row'
import { Thumb } from './thumb'

const TINTS: MenuItem['tint'][] = ['butter', 'rose', 'sky', 'mint', 'lilac']
const cap = (a: string) => a[0]!.toUpperCase() + a.slice(1)

export function ItemSheet({ item, onClose, onDelete }: { item: MenuItem | null; onClose: () => void; onDelete: (m: MenuItem) => void }) {
  const s = useStore()
  const { c } = useTheme()
  const [f, setF] = useState<MenuItem | null>(item)
  const [price, setPrice] = useState('')
  const [cost, setCost] = useState('')
  const fresh = useChanged(item)
  if (fresh) {
    setF(item)
    setPrice(item && item.price ? String(toRupees(item.price)) : '')
    setCost(item && item.cost ? String(toRupees(item.cost)) : '')
  }
  const isNew = !!item && !s.menu.some((m) => m.id === item.id)
  const margin = toPaisa(price || 0) ? Math.round(((toPaisa(price) - toPaisa(cost || 0)) / toPaisa(price)) * 100) : 0
  const valid = !!f && f.name.trim().length > 0 && toPaisa(price || 0) > 0
  const save = () => {
    if (!f || !valid) return
    upsertItem({ ...f, name: f.name.trim(), price: toPaisa(price), cost: toPaisa(cost || 0) })
    toast(`${f.name.trim()} saved.`)
    onClose()
  }
  return (
    <Sheet
      open={!!item}
      onClose={onClose}
      title={isNew ? 'Add a dish' : `Edit ${item?.name}`}
      sub={!isNew ? 'Price changes are written to the audit log.' : undefined}
      footer={
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Button label="Cancel" variant="ghost" block onPress={onClose} /></View>
            <View style={{ flex: 1 }}><Button label={isNew ? 'Add dish' : 'Save dish'} variant="primary" block disabled={!valid} onPress={save} /></View>
          </View>
          {!isNew && item ? <Button label="Delete dish" variant="danger" icon={(p) => <Trash2 {...p} />} block onPress={() => onDelete(item)} /> : null}
        </View>
      }
    >
      {f && (
        <>
          <Field label="Name"><Input value={f.name} onChangeText={(v) => setF({ ...f, name: v })} placeholder="Jhol momo, chicken" accessibilityLabel="Name" /></Field>
          <Field label="Description" help="One sentence guests read on their phones."><Input multiline value={f.description} onChangeText={(v) => setF({ ...f, description: v })} accessibilityLabel="Description" /></Field>
          <Field label="Category">
            <Select label="Category" value={f.categoryId} onChange={(v) => setF({ ...f, categoryId: v })} options={[...s.categories].sort((a, b) => a.order - b.order).map((x) => ({ value: x.id, label: x.name }))} />
          </Field>
          <Field label="Kitchen station">
            <Select label="Kitchen station" value={f.stationId} onChange={(v) => setF({ ...f, stationId: v })} options={s.stations.map((x) => ({ value: x.id, label: x.name }))} />
          </Field>
          <Field label="Price"><MoneyInput label="Price" value={price} onChange={setPrice} symbol={symbolFor(s)} /></Field>
          <Field label="Food cost" help={price ? `Margin ${margin}%` : 'Used for margins in reports.'}><MoneyInput label="Food cost" value={cost} onChange={setCost} symbol={symbolFor(s)} /></Field>
          <Field label="Diet">
            <Segmented label="Diet" block value={f.diet} onChange={(v) => setF({ ...f, diet: v })} items={[{ value: 'veg', label: 'Vegetarian' }, { value: 'nonveg', label: 'Non-vegetarian' }]} />
          </Field>
          <Field label="Spice">
            <Segmented label="Spice" block value={String(f.spice) as '0' | '1' | '2' | '3'} onChange={(v) => setF({ ...f, spice: Number(v) })} items={[{ value: '0', label: 'Not spicy' }, { value: '1', label: 'Mild' }, { value: '2', label: 'Medium' }, { value: '3', label: 'Hot' }]} />
          </Field>
          <Field label="Allergens" help="Users who list one of these see a warning before they add the dish.">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(Object.keys(ALLERGENS) as Allergen[]).map((k) => {
                const on = (f.allergens ?? []).includes(k)
                return <Chip key={k} label={ALLERGENS[k]} selected={on} onPress={() => setF({ ...f, allergens: on ? (f.allergens ?? []).filter((x) => x !== k) : [...(f.allergens ?? []), k] })} />
              })}
            </View>
          </Field>
          <Field label="Contains" help="Ingredients diners often skip, so the menu can tell them.">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {AVOIDS.map((k) => {
                const on = (f.contains ?? []).includes(k)
                return <Chip key={k} label={cap(k)} selected={on} onPress={() => setF({ ...f, contains: on ? (f.contains ?? []).filter((x) => x !== k) : [...(f.contains ?? []), k] })} />
              })}
            </View>
          </Field>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <T v="bodySM">Members only</T>
              <T v="caption" c="ink-muted">Only signed-in users can order it.</T>
            </View>
            <Switch label="Members only" value={!!f.memberOnly} onChange={(v) => setF({ ...f, memberOnly: v })} />
          </View>
          <Field label="Prep time, minutes">
            <Stepper label="Prep time, minutes" value={f.prepMin} min={1} max={120} onChange={(v) => setF({ ...f, prepMin: v })} />
          </Field>
          <Field label="Drawing" help="Shown on guest menus until a photo is added. Photo upload comes with the API.">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {Object.keys(ART).map((a) => {
                const on = f.art === a
                return (
                  <Press key={a} onPress={() => setF({ ...f, art: a as ArtName })} accessibilityLabel={`Drawing ${cap(a)}`} accessibilityState={{ selected: on }} style={{ alignItems: 'center', gap: 4, padding: 6, borderRadius: 16, borderWidth: 1.5, borderColor: on ? c.ink : 'transparent' }}>
                    <Thumb art={a as ArtName} tint={f.tint} size={56} />
                    <T v="caption" c={on ? 'ink' : 'ink-muted'}>{cap(a)}</T>
                  </Press>
                )
              })}
            </ScrollView>
          </Field>
          <Field label="Tint">
            <Segmented label="Tint" value={f.tint} onChange={(v) => setF({ ...f, tint: v })} items={TINTS.map((t) => ({ value: t, label: cap(t) }))} />
          </Field>
          <Field label="Options guests can choose">
            <View>
              {s.modGroups.map((g) => (
                <CheckRow key={g.id} label={g.name} on={f.modGroupIds.includes(g.id)} onPress={() => setF({ ...f, modGroupIds: f.modGroupIds.includes(g.id) ? f.modGroupIds.filter((x) => x !== g.id) : [...f.modGroupIds, g.id] })} />
              ))}
              {s.modGroups.length === 0 ? <T v="bodyS" c="ink-muted">No option groups yet. Add one from the Options tab.</T> : null}
            </View>
          </Field>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <T v="bodySM">Available now</T>
              <T v="caption" c="ink-muted">Turn off when the kitchen runs out.</T>
            </View>
            <Switch label="Available now" value={f.available} onChange={(v) => setF({ ...f, available: v })} />
          </View>
        </>
      )}
    </Sheet>
  )
}
