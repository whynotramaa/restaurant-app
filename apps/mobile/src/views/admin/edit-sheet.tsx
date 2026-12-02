import { useState } from 'react'
import { View } from 'react-native'
import { Button, Field, Input, Select, Sheet } from '@/components'
import { useArm } from '@/lib/hooks'

type FieldDef = { key: string; label: string; type?: 'number' | 'select'; options?: { value: string; label: string }[]; help?: string; placeholder?: string }
export type Edit = { title: string; fields: FieldDef[]; values: Record<string, string>; save: (v: Record<string, string>) => void | false; remove?: () => void }

export function EditSheet({ edit, onClose }: { edit?: Edit; onClose: () => void }) {
  const [v, setV] = useState<Record<string, string>>({})
  const [last, setLast] = useState<Edit>()
  const [armed, arm] = useArm()
  if (edit && edit !== last) {
    setLast(edit)
    setV(edit.values)
  }
  if (!edit) return <Sheet open={false} onClose={onClose}><View /></Sheet>
  const first = edit.fields[0]!.key
  return (
    <Sheet
      open
      onClose={onClose}
      title={edit.title}
      footer={
        <View style={{ gap: 8 }}>
          <Button block size="lg" variant="primary" label="Save" disabled={!v[first]?.trim()} onPress={() => { if (edit.save(v) !== false) onClose() }} />
          {edit.remove ? <Button block variant={armed ? 'danger' : 'ghost'} label={armed ? 'Tap again to delete' : 'Delete'} onPress={() => arm(() => { edit.remove!(); onClose() })} /> : null}
        </View>
      }
    >
      {edit.fields.map((f) => (
        <Field key={f.key} label={f.label} help={f.help}>
          {f.type === 'select' ? (
            <Select label={f.label} value={v[f.key] || undefined} options={f.options ?? []} onChange={(x) => setV({ ...v, [f.key]: x })} />
          ) : (
            <Input value={v[f.key] ?? ''} placeholder={f.placeholder} onChangeText={(x) => setV({ ...v, [f.key]: x })} keyboardType={f.type === 'number' ? 'decimal-pad' : 'default'} accessibilityLabel={f.label} />
          )}
        </Field>
      ))}
    </Sheet>
  )
}
