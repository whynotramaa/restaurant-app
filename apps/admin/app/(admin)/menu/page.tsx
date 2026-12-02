'use client'

import { useEffect, useMemo, useState } from 'react'
import { Plus, Search, Pencil, Trash2, ArrowUp, ArrowDown, X } from 'lucide-react'
import { newId } from '@resto/domain'
import { useStore, money, upsertItem, deleteItem, toggleAvailable, upsertCategory, deleteCategory, moveCategory, upsertModGroup, deleteModGroup, updateStation, symbolFor } from '@resto/core'
import { toPaisa, toRupees } from '@resto/core'
import { PageHead, Card, Button, Empty, Dialog, Field, Tabs, MoneyInput, Switch, Art, Diet, Spice, ConfirmDialog, toast } from '@/components/ui'
import { useQueryFlag } from '@/components/bits'
import { ALLERGENS, ART, AVOIDS } from '@resto/core'
import type { Allergen, Art as ArtName, Category, MenuItem, ModGroup } from '@resto/core'

export default function Menu() {
  const s = useStore()
  const [view, setView] = useState<'items' | 'modifiers' | 'stations'>('items')
  const cats = [...s.categories].sort((a, b) => a.order - b.order)
  const [cat, setCat] = useState('all')
  const [q, setQ] = useState('')
  const [avail, setAvail] = useState<'all' | 'on' | 'off'>('all')
  const [item, setItem] = useState<MenuItem | null>(null)
  const [catEdit, setCatEdit] = useState<Category | null>(null)
  const [catDelete, setCatDelete] = useState<Category | null>(null)
  const [itemDelete, setItemDelete] = useState<MenuItem | null>(null)
  const [group, setGroup] = useState<ModGroup | null>(null)
  const [flag] = useQueryFlag('new')

  const blank = (): MenuItem => ({ id: newId(), name: '', categoryId: cat !== 'all' ? cat : cats[0]?.id ?? '', price: 0, cost: 0, diet: 'veg', spice: 0, prepMin: 10, stationId: s.stations[0]?.id ?? '', available: true, description: '', modGroupIds: [], art: 'plate', tint: 'butter' })
  useEffect(() => {
    if (flag) setItem(blank())
  }, [flag])

  const items = useMemo(
    () => s.menu.filter((m) => (cat === 'all' || m.categoryId === cat) && (avail === 'all' || (avail === 'on' ? m.available : !m.available)) && `${m.name} ${m.description}`.toLowerCase().includes(q.toLowerCase())),
    [s.menu, cat, avail, q],
  )
  const off = s.menu.filter((m) => !m.available).length

  return (
    <div className="a-page">
      <PageHead
        title="Menu"
        sub={`${s.menu.length} dishes in ${s.categories.length} categories. ${off} marked unavailable. Changes reach guest phones and the kitchen at once.`}
        actions={
          view === 'items' ? (
            <Button variant="primary" icon={<Plus />} onClick={() => setItem(blank())}>
              Add dish
            </Button>
          ) : view === 'modifiers' ? (
            <Button variant="primary" icon={<Plus />} onClick={() => setGroup({ id: newId(), name: '', min: 0, max: 1, options: [{ id: newId(), name: '', price: 0 }] })}>
              Add option group
            </Button>
          ) : undefined
        }
      />
      <Tabs label="Menu" value={view} onChange={setView} items={[{ value: 'items', label: 'Dishes', count: s.menu.length }, { value: 'modifiers', label: 'Options', count: s.modGroups.length }, { value: 'stations', label: 'Kitchen stations', count: s.stations.length }]} />

      {view === 'items' && (
        <div className="a-menu-layout">
          <nav aria-label="Categories" className="a-stack-s">
            <div className="a-cat-list">
              <button type="button" className="a-cat-btn" aria-current={cat === 'all'} onClick={() => setCat('all')}>
                All dishes <small>{s.menu.length}</small>
              </button>
              {cats.map((c) => (
                <button key={c.id} type="button" className="a-cat-btn" aria-current={cat === c.id} onClick={() => setCat(c.id)}>
                  <span className="a-ellipsis">{c.name}</span>
                  <small>{s.menu.filter((m) => m.categoryId === c.id).length}</small>
                </button>
              ))}
            </div>
            <Button variant="ghost" size="xs" icon={<Plus />} onClick={() => setCatEdit({ id: newId(), name: '', order: cats.length })} style={{ alignSelf: 'flex-start' }}>
              Add category
            </Button>
          </nav>

          <div className="a-stack">
            <div className="a-toolbar">
              <div className="a-search">
                <Search aria-hidden="true" />
                <input className="a-input" placeholder="Search dishes" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search dishes" />
              </div>
              <Tabs label="Availability" value={avail} onChange={setAvail} items={[{ value: 'all', label: 'All' }, { value: 'on', label: 'Available' }, { value: 'off', label: 'Unavailable', count: off }]} />
              <div className="a-grow" />
              {cat !== 'all' && (
                <div className="a-row-s">
                  <Button size="xs" variant="ghost" icon={<ArrowUp />} aria-label="Move category up" onClick={() => moveCategory(cat, -1)} />
                  <Button size="xs" variant="ghost" icon={<ArrowDown />} aria-label="Move category down" onClick={() => moveCategory(cat, 1)} />
                  <Button size="xs" variant="ghost" icon={<Pencil />} onClick={() => setCatEdit(s.categories.find((c) => c.id === cat) ?? null)}>
                    Rename
                  </Button>
                  <Button size="xs" variant="ghost" icon={<Trash2 />} aria-label="Delete category" onClick={() => setCatDelete(s.categories.find((c) => c.id === cat) ?? null)} />
                </div>
              )}
            </div>

            <div className="a-card is-flush">
              {items.length === 0 ? (
                <Empty art="plate" title="No dishes here yet." body={q ? `Nothing matches “${q}”.` : 'Add the first dish to this category. It appears on guest phones as soon as you save.'} action={<Button variant="primary" icon={<Plus />} onClick={() => setItem(blank())}>Add dish</Button>} />
              ) : (
                <div className="a-table-wrap">
                  <table className="a-table">
                    <thead>
                      <tr>
                        <th>Dish</th>
                        <th>Station</th>
                        <th className="is-num">Price</th>
                        <th className="is-num">Margin</th>
                        <th>Available</th>
                        <th className="is-actions"><span className="a-sr">Actions</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((m) => (
                        <tr key={m.id} className={m.available ? '' : 'is-muted'}>
                          <td>
                            <div className="a-row">
                              <span className={`a-item-thumb t-${m.tint}`}>
                                <Art name={m.art} />
                              </span>
                              <div className="a-cell-main" style={{ maxWidth: 360 }}>
                                <strong className="a-row-s">
                                  <Diet veg={m.diet === 'veg'} />
                                  <span className="a-ellipsis">{m.name}</span>
                                  {m.spice > 0 && <Spice level={m.spice} />}
                                </strong>
                                <span className="a-ellipsis">{m.description}</span>
                              </div>
                            </div>
                          </td>
                          <td className="a-muted">
                            {s.stations.find((x) => x.id === m.stationId)?.name}
                            <div className="a-small a-faint">{m.prepMin} min</div>
                          </td>
                          <td className="is-num a-strong">{money(s, m.price)}</td>
                          <td className="is-num a-muted">{m.price ? Math.round(((m.price - m.cost) / m.price) * 100) : 0}%</td>
                          <td>
                            <Switch checked={m.available} label={`${m.name} available`} onChange={() => { toggleAvailable(m.id); toast(`${m.name} ${m.available ? 'marked unavailable' : 'back on the menu'}.`) }} />
                          </td>
                          <td className="is-actions">
                            <Button size="xs" variant="ghost" icon={<Pencil />} aria-label={`Edit ${m.name}`} onClick={() => setItem(m)} />
                            <Button size="xs" variant="ghost" icon={<Trash2 />} aria-label={`Delete ${m.name}`} onClick={() => setItemDelete(m)} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {view === 'modifiers' && (
        <div className="a-grid">
          {s.modGroups.map((g) => (
            <div key={g.id} className="a-span-6">
              <Card title={g.name} sub={`${g.min ? 'Required' : 'Optional'}, up to ${g.max} · used on ${s.menu.filter((m) => m.modGroupIds.includes(g.id)).length} dishes`} action={<Button size="xs" variant="ghost" icon={<Pencil />} onClick={() => setGroup(g)}>Edit</Button>}>
                <div className="a-list">
                  {g.options.map((o) => (
                    <div key={o.id} className="a-list-row" style={{ minHeight: 44 }}>
                      <span className="a-grow">{o.name}</span>
                      <span className="a-num a-muted">{o.price ? `+${money(s, o.price)}` : 'No charge'}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          ))}
        </div>
      )}

      {view === 'stations' && (
        <Card title="Kitchen stations" sub="Ticket heads turn amber after the first time and red after the second, on the kitchen screen." flush>
          <div className="a-table-wrap">
            <table className="a-table">
              <thead>
                <tr>
                  <th>Station</th>
                  <th className="is-num">Dishes</th>
                  <th>Amber after, min</th>
                  <th>Red after, min</th>
                </tr>
              </thead>
              <tbody>
                {s.stations.map((st) => (
                  <tr key={st.id}>
                    <td className="a-strong">{st.name}</td>
                    <td className="is-num">{s.menu.filter((m) => m.stationId === st.id).length}</td>
                    <td style={{ width: 160 }}>
                      <input className="a-input a-num" type="number" min={1} defaultValue={st.warnMin} aria-label={`${st.name} amber after`} onBlur={(e) => Number(e.target.value) !== st.warnMin && (updateStation(st.id, Number(e.target.value), st.lateMin), toast(`${st.name} timers saved.`))} />
                    </td>
                    <td style={{ width: 160 }}>
                      <input className="a-input a-num" type="number" min={1} defaultValue={st.lateMin} aria-label={`${st.name} red after`} onBlur={(e) => Number(e.target.value) !== st.lateMin && (updateStation(st.id, st.warnMin, Number(e.target.value)), toast(`${st.name} timers saved.`))} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ItemDialog item={item} onClose={() => setItem(null)} />
      <GroupDialog group={group} onClose={() => setGroup(null)} />
      <CategoryDialog c={catEdit} onClose={() => setCatEdit(null)} />
      <ConfirmDialog open={!!catDelete} onClose={() => setCatDelete(null)} title={`Delete ${catDelete?.name}?`} body={`This also removes its ${s.menu.filter((m) => m.categoryId === catDelete?.id).length} dishes from every menu. Past bills keep their lines.`} confirm="Delete category" danger onConfirm={() => { if (catDelete) { deleteCategory(catDelete.id); setCat('all'); toast(`${catDelete.name} deleted.`) } }} />
      <ConfirmDialog open={!!itemDelete} onClose={() => setItemDelete(null)} title={`Delete ${itemDelete?.name}?`} body="It leaves guest menus and the order screen at once. Past bills keep their lines. To hide it for a while, mark it unavailable instead." confirm="Delete dish" danger onConfirm={() => { if (itemDelete) { deleteItem(itemDelete.id); toast(`${itemDelete.name} deleted.`) } }} />
    </div>
  )
}

function ItemDialog({ item, onClose }: { item: MenuItem | null; onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState<MenuItem | null>(item)
  const [price, setPrice] = useState('')
  const [cost, setCost] = useState('')
  useEffect(() => {
    setF(item)
    setPrice(item && item.price ? String(toRupees(item.price)) : '')
    setCost(item && item.cost ? String(toRupees(item.cost)) : '')
  }, [item])
  const isNew = item && !s.menu.some((m) => m.id === item.id)
  const margin = toPaisa(price || 0) ? Math.round(((toPaisa(price) - toPaisa(cost || 0)) / toPaisa(price)) * 100) : 0
  return (
    <Dialog
      open={!!item}
      onClose={onClose}
      wide
      title={isNew ? 'Add a dish' : `Edit ${item?.name}`}
      sub={!isNew ? 'Price changes are written to the audit log.' : undefined}
      onSubmit={() => {
        if (!f) return
        upsertItem({ ...f, price: toPaisa(price), cost: toPaisa(cost || 0) })
        toast(`${f.name} saved.`)
        onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">{isNew ? 'Add dish' : 'Save dish'}</Button>
        </>
      }
    >
      {f && (
        <div className="a-form">
          <Field label="Name" htmlFor="i-name" full>
            <input id="i-name" className="a-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Jhol momo, chicken" required autoFocus />
          </Field>
          <Field label="Description" htmlFor="i-desc" full help="One sentence guests read on their phones.">
            <textarea id="i-desc" className="a-textarea" style={{ minHeight: 72 }} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </Field>
          <Field label="Category" htmlFor="i-cat">
            <select id="i-cat" className="a-select" value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })}>
              {[...s.categories].sort((a, b) => a.order - b.order).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Kitchen station" htmlFor="i-station">
            <select id="i-station" className="a-select" value={f.stationId} onChange={(e) => setF({ ...f, stationId: e.target.value })}>
              {s.stations.map((x) => (
                <option key={x.id} value={x.id}>{x.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Price" htmlFor="i-price">
            <MoneyInput id="i-price" value={price} onChange={setPrice} symbol={symbolFor(s)} required min={1} />
          </Field>
          <Field label="Food cost" htmlFor="i-cost" help={price ? `Margin ${margin}%` : 'Used for margins in reports.'}>
            <MoneyInput id="i-cost" value={cost} onChange={setCost} symbol={symbolFor(s)} />
          </Field>
          <Field label="Diet" htmlFor="i-diet">
            <select id="i-diet" className="a-select" value={f.diet} onChange={(e) => setF({ ...f, diet: e.target.value as MenuItem['diet'] })}>
              <option value="veg">Vegetarian</option>
              <option value="nonveg">Non-vegetarian</option>
            </select>
          </Field>
          <Field label="Spice" htmlFor="i-spice">
            <select id="i-spice" className="a-select" value={f.spice} onChange={(e) => setF({ ...f, spice: Number(e.target.value) })}>
              <option value={0}>Not spicy</option>
              <option value={1}>Mild</option>
              <option value={2}>Medium</option>
              <option value={3}>Hot</option>
            </select>
          </Field>
          <Field label="Prep time, minutes" htmlFor="i-prep">
            <input id="i-prep" className="a-input" type="number" min={1} value={f.prepMin} onChange={(e) => setF({ ...f, prepMin: Number(e.target.value) })} />
          </Field>
          <Field label="Allergens" full help="Users who list one of these see a warning before they add the dish.">
            <div className="a-row-s a-wrap" role="group" aria-label="Allergens">
              {(Object.keys(ALLERGENS) as Allergen[]).map((k) => {
                const on = (f.allergens ?? []).includes(k)
                return <button key={k} type="button" className="m-chip" aria-pressed={on} onClick={() => setF({ ...f, allergens: on ? (f.allergens ?? []).filter((x) => x !== k) : [...(f.allergens ?? []), k] })}>{ALLERGENS[k]}</button>
              })}
            </div>
          </Field>
          <Field label="Contains" full help="Ingredients diners often skip, so the menu can tell them.">
            <div className="a-row-s a-wrap" role="group" aria-label="Contains">
              {AVOIDS.map((k) => {
                const on = (f.contains ?? []).includes(k)
                return <button key={k} type="button" className="m-chip" aria-pressed={on} onClick={() => setF({ ...f, contains: on ? (f.contains ?? []).filter((x) => x !== k) : [...(f.contains ?? []), k] })}>{k[0]!.toUpperCase() + k.slice(1)}</button>
              })}
            </div>
          </Field>
          <Field label="Members only" help="Only signed-in users can order it.">
            <Switch label="Members only" checked={!!f.memberOnly} onChange={(v) => setF({ ...f, memberOnly: v })} />
          </Field>
          <Field label="Drawing" htmlFor="i-art" help="Shown on guest menus until a photo is added.">
            <div className="a-row-s">
              <span className={`a-item-thumb t-${f.tint}`}>
                <Art name={f.art} />
              </span>
              <select id="i-art" className="a-select" value={f.art} onChange={(e) => setF({ ...f, art: e.target.value as ArtName })}>
                {Object.keys(ART).map((a) => (
                  <option key={a} value={a}>{a[0].toUpperCase() + a.slice(1)}</option>
                ))}
              </select>
            </div>
          </Field>
          <div className="a-field is-full">
            <span className="a-field-label">Options guests can choose</span>
            <div className="a-row a-wrap" style={{ gap: 16 }}>
              {s.modGroups.map((g) => (
                <label key={g.id} className="a-check">
                  <input type="checkbox" checked={f.modGroupIds.includes(g.id)} onChange={(e) => setF({ ...f, modGroupIds: e.target.checked ? [...f.modGroupIds, g.id] : f.modGroupIds.filter((x) => x !== g.id) })} />
                  {g.name}
                </label>
              ))}
            </div>
          </div>
          <div className="a-field is-full">
            <div className="a-between">
              <span className="a-cell-main">
                <strong style={{ fontSize: 14 }}>Available now</strong>
                <span>Turn off when the kitchen runs out.</span>
              </span>
              <Switch checked={f.available} onChange={(v) => setF({ ...f, available: v })} label="Available now" />
            </div>
          </div>
        </div>
      )}
    </Dialog>
  )
}

function GroupDialog({ group, onClose }: { group: ModGroup | null; onClose: () => void }) {
  const s = useStore()
  const [g, setG] = useState<ModGroup | null>(group)
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    setG(group)
    setArmed(false)
  }, [group])
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(t)
  }, [armed])
  const isNew = group && !s.modGroups.some((x) => x.id === group.id)
  return (
    <Dialog
      open={!!group}
      onClose={onClose}
      wide
      title={isNew ? 'Add an option group' : `Edit ${group?.name}`}
      sub="Options such as momo style or heat. Prices add to the dish price."
      onSubmit={() => {
        if (!g) return
        upsertModGroup({ ...g, options: g.options.filter((o) => o.name.trim()) })
        toast(`${g.name} saved.`)
        onClose()
      }}
      footer={
        <>
          {!isNew && (
            <Button variant={armed ? 'danger' : 'ghost'} icon={<Trash2 />} aria-live="polite" onClick={() => { if (!armed) return setArmed(true); if (group) { deleteModGroup(group.id); toast(`${group.name} deleted.`); onClose() } }} style={{ marginRight: 'auto' }}>
              {armed ? 'Click again to delete' : 'Delete group'}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">Save options</Button>
        </>
      }
    >
      {g && (
        <>
          <div className="a-form a-form-3">
            <Field label="Group name" htmlFor="g-name">
              <input id="g-name" className="a-input" value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} required autoFocus />
            </Field>
            <Field label="Must choose at least" htmlFor="g-min">
              <input id="g-min" className="a-input" type="number" min={0} max={g.max} value={g.min} onChange={(e) => setG({ ...g, min: Number(e.target.value) })} />
            </Field>
            <Field label="Can choose up to" htmlFor="g-max">
              <input id="g-max" className="a-input" type="number" min={1} value={g.max} onChange={(e) => setG({ ...g, max: Number(e.target.value) })} />
            </Field>
          </div>
          <div className="a-stack-s">
            <span className="a-field-label">Options</span>
            {g.options.map((o, i) => (
              <div key={o.id} className="a-row">
                <input className="a-input a-grow" value={o.name} placeholder="Option name" aria-label={`Option ${i + 1} name`} onChange={(e) => setG({ ...g, options: g.options.map((x) => (x.id === o.id ? { ...x, name: e.target.value } : x)) })} />
                <div style={{ width: 160, flex: 'none' }}>
                  <MoneyInput value={o.price ? String(toRupees(o.price)) : ''} onChange={(v) => setG({ ...g, options: g.options.map((x) => (x.id === o.id ? { ...x, price: toPaisa(v || 0) } : x)) })} symbol={`+${symbolFor(s)}`} />
                </div>
                <Button variant="ghost" icon={<X />} aria-label={`Remove option ${i + 1}`} onClick={() => setG({ ...g, options: g.options.filter((x) => x.id !== o.id) })} />
              </div>
            ))}
            <Button variant="ghost" size="xs" icon={<Plus />} style={{ alignSelf: 'flex-start' }} onClick={() => setG({ ...g, options: [...g.options, { id: newId(), name: '', price: 0 }] })}>
              Add option
            </Button>
          </div>
        </>
      )}
    </Dialog>
  )
}

function CategoryDialog({ c, onClose }: { c: Category | null; onClose: () => void }) {
  const s = useStore()
  const [name, setName] = useState('')
  useEffect(() => setName(c?.name ?? ''), [c])
  const isNew = c && !s.categories.some((x) => x.id === c.id)
  return (
    <Dialog
      open={!!c}
      onClose={onClose}
      title={isNew ? 'Add a category' : 'Rename category'}
      onSubmit={() => {
        if (!c) return
        upsertCategory({ ...c, name: name.trim() })
        toast(`${name.trim()} saved.`)
        onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!name.trim()}>Save category</Button>
        </>
      }
    >
      <Field label="Category name" htmlFor="c-name">
        <input id="c-name" className="a-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Momo" required autoFocus />
      </Field>
    </Dialog>
  )
}
