'use client'

import { useEffect, useState } from 'react'
import { Button, Dialog, Field } from './ui'

type FieldDef = { key: string; label: string; type?: 'number' | 'select' | 'date' | 'time'; options?: { value: string; label: string }[]; help?: string; placeholder?: string }
export type Edit = { title: string; fields: FieldDef[]; values: Record<string, string>; save: (v: Record<string, string>) => void | false; remove?: () => void }

export function EditDialog({ edit, onClose }: { edit?: Edit; onClose: () => void }) {
  const [v, setV] = useState<Record<string, string>>({})
  const [last, setLast] = useState<Edit>()
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(t)
  }, [armed])
  if (edit && edit !== last) {
    setLast(edit)
    setV(edit.values)
    setArmed(false)
  }
  if (!edit) return null
  const first = edit.fields[0]!.key
  return (
    <Dialog
      open
      onClose={onClose}
      title={edit.title}
      onSubmit={() => {
        if (!v[first]?.trim()) return
        if (edit.save(v) !== false) onClose()
      }}
      footer={
        <>
          {edit.remove && (
            <Button variant={armed ? 'danger' : 'ghost'} aria-live="polite" onClick={() => (armed ? (edit.remove!(), onClose()) : setArmed(true))}>
              {armed ? 'Click again to delete' : 'Delete'}
            </Button>
          )}
          <div className="a-grow" />
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!v[first]?.trim()}>Save</Button>
        </>
      }
    >
      {edit.fields.map((f) => (
        <Field key={f.key} label={f.label} help={f.help} htmlFor={`e-${f.key}`}>
          {f.type === 'select' ? (
            <select id={`e-${f.key}`} className="a-select" value={v[f.key] ?? ''} onChange={(e) => setV({ ...v, [f.key]: e.target.value })}>
              <option value="">Choose one</option>
              {(f.options ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ) : (
            <input id={`e-${f.key}`} className="a-input" type={f.type ?? 'text'} step={f.type === 'number' ? 'any' : undefined} placeholder={f.placeholder} value={v[f.key] ?? ''} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} />
          )}
        </Field>
      ))}
    </Dialog>
  )
}
