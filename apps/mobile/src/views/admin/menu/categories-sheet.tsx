import { useState } from 'react'
import { View } from 'react-native'
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from '@/components/icons'
import { newId } from '@resto/domain'
import { moveCategory, upsertCategory, useStore, type Category } from '@resto/core'
import { Button, Field, IconButton, Input, Sheet, T, toast } from '@/components'
import { useTheme } from '@/theme'
import { useChanged } from '@/lib/hooks'

export function CategoriesSheet({ open, onClose, onDelete }: { open: boolean; onClose: () => void; onDelete: (c: Category) => void }) {
  const s = useStore()
  const { c } = useTheme()
  const cats = [...s.categories].sort((a, b) => a.order - b.order)
  const [edit, setEdit] = useState<Category | null>(null)
  const [name, setName] = useState('')
  const opened = useChanged(open)
  if (opened && !open) setEdit(null)
  const editing = useChanged(edit)
  if (editing) setName(edit?.name ?? '')
  const isNew = !!edit && !s.categories.some((x) => x.id === edit.id)
  return (
    <Sheet open={open} onClose={onClose} title={edit ? (isNew ? 'Add a category' : 'Rename category') : 'Categories'} sub={edit ? undefined : 'Order here is the order guests see.'}>
      {edit ? (
        <>
          <Field label="Category name"><Input value={name} onChangeText={setName} placeholder="Momo" autoFocus accessibilityLabel="Category name" /></Field>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Button label="Cancel" variant="ghost" block onPress={() => setEdit(null)} /></View>
            <View style={{ flex: 1 }}>
              <Button label="Save category" variant="primary" block disabled={!name.trim()} onPress={() => { upsertCategory({ ...edit, name: name.trim() }); toast(`${name.trim()} saved.`); setEdit(null) }} />
            </View>
          </View>
        </>
      ) : (
        <>
          <View>
            {cats.map((x, i) => (
              <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 56, borderBottomWidth: 1, borderBottomColor: c.line }}>
                <View style={{ flex: 1 }}>
                  <T v="bodySM" numberOfLines={1}>{x.name}</T>
                  <T v="caption" c="ink-muted">{s.menu.filter((m) => m.categoryId === x.id).length} dishes</T>
                </View>
                <IconButton icon={(p) => <ArrowUp {...p} />} label={`Move ${x.name} up`} size={44} onPress={() => i > 0 && moveCategory(x.id, -1)} />
                <IconButton icon={(p) => <ArrowDown {...p} />} label={`Move ${x.name} down`} size={44} onPress={() => i < cats.length - 1 && moveCategory(x.id, 1)} />
                <IconButton icon={(p) => <Pencil {...p} />} label={`Rename ${x.name}`} size={44} onPress={() => setEdit(x)} />
                <IconButton icon={(p) => <Trash2 {...p} />} label={`Delete ${x.name}`} size={44} tone={c.danger} onPress={() => onDelete(x)} />
              </View>
            ))}
          </View>
          <Button label="Add category" variant="secondary" icon={(p) => <Plus {...p} />} onPress={() => setEdit({ id: newId(), name: '', order: cats.length })} />
        </>
      )}
    </Sheet>
  )
}
