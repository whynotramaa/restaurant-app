import { useState } from 'react'
import { View } from 'react-native'
import { Plus, Trash2, X } from '@/components/icons'
import { newId } from '@resto/domain'
import { deleteModGroup, symbolFor, toPaisa, toRupees, upsertModGroup, useStore, type ModGroup } from '@resto/core'
import { Button, Field, IconButton, Input, MoneyInput, Sheet, Stepper, toast } from '@/components'
import { useTheme } from '@/theme'
import { useArm, useChanged } from '@/lib/hooks'

export function GroupSheet({ group, onClose }: { group: ModGroup | null; onClose: () => void }) {
  const s = useStore()
  const { c } = useTheme()
  const [g, setG] = useState<ModGroup | null>(group)
  const [armed, arm] = useArm()
  const fresh = useChanged(group)
  if (fresh) setG(group)
  const isNew = !!group && !s.modGroups.some((x) => x.id === group.id)
  const valid = !!g && g.name.trim().length > 0
  return (
    <Sheet
      open={!!group}
      onClose={onClose}
      title={isNew ? 'Add an option group' : `Edit ${group?.name}`}
      sub="Options such as momo style or heat. Prices add to the dish price."
      footer={
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Button label="Cancel" variant="ghost" block onPress={onClose} /></View>
            <View style={{ flex: 1 }}>
              <Button
                label="Save options"
                variant="primary"
                block
                disabled={!valid}
                onPress={() => {
                  if (!g) return
                  upsertModGroup({ ...g, name: g.name.trim(), options: g.options.filter((o) => o.name.trim()) })
                  toast(`${g.name.trim()} saved.`)
                  onClose()
                }}
              />
            </View>
          </View>
          {!isNew && group ? <Button label={armed ? 'Tap again to delete' : 'Delete group'} variant={armed ? 'danger' : 'ghost'} icon={(p) => <Trash2 {...p} />} block onPress={() => arm(() => { deleteModGroup(group.id); toast(`${group.name} deleted.`); onClose() })} /> : null}
        </View>
      }
    >
      {g && (
        <>
          <Field label="Group name"><Input value={g.name} onChangeText={(v) => setG({ ...g, name: v })} accessibilityLabel="Group name" /></Field>
          <Field label="Must choose at least"><Stepper label="Must choose at least" value={g.min} min={0} max={g.max} onChange={(v) => setG({ ...g, min: v })} /></Field>
          <Field label="Can choose up to"><Stepper label="Can choose up to" value={g.max} min={Math.max(1, g.min)} max={20} onChange={(v) => setG({ ...g, max: v })} /></Field>
          <Field label="Options">
            <View style={{ gap: 12 }}>
              {g.options.map((o, i) => (
                <View key={o.id} style={{ gap: 8, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: c.line }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Input value={o.name} placeholder="Option name" accessibilityLabel={`Option ${i + 1} name`} onChangeText={(v) => setG({ ...g, options: g.options.map((x) => (x.id === o.id ? { ...x, name: v } : x)) })} />
                    </View>
                    <IconButton icon={(p) => <X {...p} />} label={`Remove option ${i + 1}`} onPress={() => setG({ ...g, options: g.options.filter((x) => x.id !== o.id) })} />
                  </View>
                  <MoneyInput label={`Option ${i + 1} price change`} symbol={`+${symbolFor(s)}`} value={o.price ? String(toRupees(o.price)) : ''} onChange={(v) => setG({ ...g, options: g.options.map((x) => (x.id === o.id ? { ...x, price: toPaisa(v || 0) } : x)) })} />
                </View>
              ))}
              <Button label="Add option" variant="ghost" size="sm" icon={(p) => <Plus {...p} />} onPress={() => setG({ ...g, options: [...g.options, { id: newId(), name: '', price: 0 }] })} />
            </View>
          </Field>
        </>
      )}
    </Sheet>
  )
}
