import { useState } from 'react'
import { View } from 'react-native'
import { Check } from '@/components/icons'
import { useStore } from '@resto/core'
import type { MenuItem } from '@resto/core'
import { Art, Button, Field, Input, Press, Segmented, Sheet, Stepper, T } from '@/components'
import { useTheme } from '@/theme'
import { alpha, useChanged } from '@/lib/hooks'
import { useMoney } from '@/lib/money'

export type Picked = { item: MenuItem; qty: number; mods?: string; extra: number; note?: string; course: number }

export function ItemSheet({ item, onClose, onAdd }: { item: MenuItem | null; onClose: () => void; onAdd: (p: Picked) => void }) {
  const s = useStore()
  const { c } = useTheme()
  const { m, symbol } = useMoney()
  const [chosen, setChosen] = useState<Record<string, string[]>>({})
  const [note, setNote] = useState('')
  const [course, setCourse] = useState<'1' | '2' | '3'>('1')
  const [qty, setQty] = useState(1)
  const groups = item ? s.modGroups.filter((g) => item.modGroupIds.includes(g.id)) : []
  const fresh = useChanged(item?.id)
  if (fresh) {
    setChosen(Object.fromEntries(groups.map((g) => [g.id, g.min === 1 && g.max === 1 ? [g.options[0]!.id] : []])))
    setNote('')
    setCourse('1')
    setQty(1)
  }
  const opts = groups.flatMap((g) => g.options.filter((o) => chosen[g.id]?.includes(o.id)))
  const extra = opts.reduce((a, o) => a + o.price, 0)
  const missing = groups.some((g) => (chosen[g.id]?.length ?? 0) < g.min)
  const toggle = (gid: string, oid: string, max: number) =>
    setChosen((cur) => {
      const now = cur[gid] ?? []
      if (max === 1) return { ...cur, [gid]: now.includes(oid) ? [] : [oid] }
      if (now.includes(oid)) return { ...cur, [gid]: now.filter((x) => x !== oid) }
      return now.length >= max ? cur : { ...cur, [gid]: [...now, oid] }
    })
  const price = item ? (item.price + extra) * qty : 0
  return (
    <Sheet
      open={!!item}
      onClose={onClose}
      title={item?.name ?? ''}
      sub={item?.description}
      footer={
        <Button
          variant="primary"
          size="lg"
          block
          disabled={missing}
          label={`Add to order · ${m(price)}`}
          onPress={() => {
            if (!item) return
            onAdd({ item, qty, mods: opts.map((o) => o.name).join(', ') || undefined, extra, note: note.trim() || undefined, course: Number(course) })
            onClose()
          }}
        />
      }
    >
      {item ? (
        <View style={{ alignItems: 'center' }}>
          <View style={{ width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: alpha(c[`pop-${item.tint}`] as string, 0.18) }}>
            <Art name={item.art} size={64} />
          </View>
        </View>
      ) : null}
      {groups.map((g) => {
        const single = g.max === 1
        return (
          <View key={g.id} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <T v="cardTitle">{g.name}</T>
              <T v="bodyS" c="ink-muted">{g.min ? 'Required' : `Up to ${g.max}`}</T>
            </View>
            {g.options.map((o) => {
              const on = chosen[g.id]?.includes(o.id) ?? false
              return (
                <Press key={o.id} scale={0.99} onPress={() => toggle(g.id, o.id, g.max)} accessibilityRole={single ? 'radio' : 'checkbox'} accessibilityState={{ checked: on }} accessibilityLabel={`${o.name}${o.price > 0 ? `, plus ${symbol} ${o.price / 100}` : ''}`} style={{ minHeight: 48, borderRadius: 14, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: on ? c['accent-soft'] : c['surface-2'] }}>
                  <View style={{ width: 22, height: 22, borderRadius: single ? 11 : 6, borderWidth: 1.5, borderColor: on ? c['accent-ink'] : c['line-strong'], alignItems: 'center', justifyContent: 'center' }}>
                    {on ? single ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c['accent-ink'] }} /> : <Check size={14} color={c['accent-ink']} /> : null}
                  </View>
                  <T v="body" style={{ flex: 1 }}>{o.name}</T>
                  {o.price > 0 ? <T v="bodyS" c="ink-muted" tabular>+{symbol} {o.price / 100}</T> : null}
                </Press>
              )
            })}
          </View>
        )
      })}
      <Field label="Note for the kitchen">
        <Input value={note} onChangeText={setNote} placeholder="Note for the kitchen" accessibilityLabel="Note for the kitchen" />
      </Field>
      <Field label="Course" help="Course 1 goes now. Later courses wait until you send them.">
        <Segmented label="Course" block value={course} onChange={setCourse} items={[{ value: '1', label: '1' }, { value: '2', label: '2' }, { value: '3', label: '3' }]} />
      </Field>
      <Field label="Quantity">
        <Stepper label={`Quantity of ${item?.name ?? 'item'}`} value={qty} onChange={setQty} min={1} />
      </Field>
    </Sheet>
  )
}
