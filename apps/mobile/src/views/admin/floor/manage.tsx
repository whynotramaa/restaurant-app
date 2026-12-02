import { useState } from 'react'
import { View } from 'react-native'
import { Plus } from '@/components/icons'
import { useStore, upsertTable, deleteTable, upsertArea, type TableShape } from '@resto/core'
import { newId } from '@resto/domain'
import { Button, ConfirmSheet, Field, Input, ListCard, Row, Section, Segmented, Select, Sheet, Stepper, TableStatus, T, toast } from '@/components'

type Edit = { id: string; label: string; areaId: string; seats: number; shape: TableShape; auto: boolean; isNew: boolean }

const autoShape = (n: number): TableShape => (n >= 6 ? 'long' : n <= 3 ? 'round' : 'square')

export function ManageTables() {
  const s = useStore()
  const [edit, setEdit] = useState<Edit | null>(null)
  const [remove, setRemove] = useState(false)
  const [areaName, setAreaName] = useState('')
  const cur = edit ? s.tables.find((t) => t.id === edit.id) : undefined

  const save = () => {
    if (!edit) return
    const label = edit.label.trim()
    if (!label) return toast('Give the table a name first.', { tone: 'danger' })
    if (s.tables.some((t) => t.label.toLowerCase() === label.toLowerCase() && t.id !== edit.id)) return toast(`There is already a Table ${label}.`, { tone: 'danger' })
    upsertTable({ id: edit.id, label, areaId: edit.areaId, seats: Math.max(1, edit.seats), shape: edit.shape })
    toast(`Table ${label} saved.`)
    setEdit(null)
  }

  return (
    <Section title="Tables and areas">
      <T v="bodyS" c="ink-muted">Add, rename and remove tables. Tables in use cannot be removed. Drag to arrange is on the web dashboard.</T>
      <Button label="Add table" icon={(p) => <Plus {...p} />} variant="secondary" block onPress={() => setEdit({ id: newId(), label: '', areaId: s.areas[0]?.id ?? '', seats: 4, shape: 'square', auto: true, isNew: true })} />
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Input placeholder="New area, e.g. Private room" value={areaName} onChangeText={setAreaName} accessibilityLabel="New area name" />
        </View>
        <Button
          label="Add area"
          onPress={() => {
            const n = areaName.trim()
            if (!n) return
            upsertArea({ id: newId(), name: n })
            toast(`${n} added.`)
            setAreaName('')
          }}
        />
      </View>
      <ListCard>
        {s.tables.map((t, i) => (
          <Row
            key={t.id}
            last={i === s.tables.length - 1}
            title={`Table ${t.label}`}
            sub={`${s.areas.find((a) => a.id === t.areaId)?.name} · ${t.seats} seats · ${t.shape}`}
            right={<TableStatus state={t.state} live={false} />}
            accessibilityLabel={`Edit Table ${t.label}`}
            onPress={() => setEdit({ id: t.id, label: t.label, areaId: t.areaId, seats: t.seats, shape: t.shape, auto: false, isNew: false })}
          />
        ))}
      </ListCard>

      <Sheet
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.isNew ? 'Add table' : `Edit Table ${cur?.label ?? ''}`}
        footer={
          <View style={{ gap: 8 }}>
            <Button block variant="primary" label="Save table" onPress={save} />
            {edit && !edit.isNew && (
              <Button block variant="ghost" label="Remove table" disabled={cur?.state !== 'free'} onPress={() => setRemove(true)} />
            )}
            {edit && !edit.isNew && cur?.state !== 'free' && <T v="caption" c="ink-muted">Tables in use cannot be removed.</T>}
          </View>
        }
      >
        {edit && (
          <View style={{ gap: 16 }}>
            <Field label="Table name">
              <Input value={edit.label} onChangeText={(v) => setEdit({ ...edit, label: v })} autoFocus={edit.isNew} accessibilityLabel="Table name" />
            </Field>
            <Field label="Area">
              <Select label="Area" value={edit.areaId} options={s.areas.map((a) => ({ value: a.id, label: a.name }))} onChange={(v) => setEdit({ ...edit, areaId: v })} />
            </Field>
            <Field label="Seats" help="The table takes its shape from the chair count. Pick a shape to override it.">
              <Stepper label="Seats" value={edit.seats} min={1} max={20} onChange={(n) => setEdit({ ...edit, seats: n, shape: edit.auto ? autoShape(n) : edit.shape })} />
            </Field>
            <Field label="Shape">
              <Segmented label="Shape" block value={edit.shape} onChange={(v) => setEdit({ ...edit, shape: v, auto: false })} items={[{ value: 'round', label: 'Round' }, { value: 'square', label: 'Square' }, { value: 'long', label: 'Long' }]} />
            </Field>
          </View>
        )}
      </Sheet>

      <ConfirmSheet
        open={remove}
        onClose={() => setRemove(false)}
        title={`Remove Table ${cur?.label ?? ''}?`}
        body="The table leaves the floor. Bills already paid keep its name."
        confirm="Remove table"
        danger
        onConfirm={() => {
          if (!edit) return
          deleteTable(edit.id)
          toast(`Table ${cur?.label} removed.`)
          setEdit(null)
        }}
      />
    </Section>
  )
}
