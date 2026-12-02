import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { ListOrdered, Pencil, Plus } from '@/components/icons'
import { newId } from '@resto/domain'
import { deleteCategory, deleteItem, toggleAvailable, updateStation, useStore, type MenuItem, type ModGroup } from '@resto/core'
import { Button, Card, ConfirmSheet, Diet, Empty, ListCard, Row, Screen, SearchInput, Section, Segmented, Spice, Stepper, Switch, T, toast } from '@/components'
import { useMoney } from '@/lib/money'
import { ItemSheet } from '@/views/admin/menu/item-sheet'
import { GroupSheet } from '@/views/admin/menu/group-sheet'
import { CategoriesSheet } from '@/views/admin/menu/categories-sheet'
import { Thumb } from '@/views/admin/menu/thumb'
import { useChanged } from '@/lib/hooks'

export default function Menu() {
  const s = useStore()
  const { m } = useMoney()
  const params = useLocalSearchParams<{ new?: string }>()
  const [view, setView] = useState<'items' | 'modifiers' | 'stations'>('items')
  const cats = [...s.categories].sort((a, b) => a.order - b.order)
  const [cat, setCat] = useState('all')
  const [q, setQ] = useState('')
  const [avail, setAvail] = useState<'all' | 'on' | 'off'>('all')
  const [item, setItem] = useState<MenuItem | null>(null)
  const [group, setGroup] = useState<ModGroup | null>(null)
  const [cats$, setCats$] = useState(false)
  const [catDelete, setCatDelete] = useState<string | null>(null)
  const [itemDelete, setItemDelete] = useState<MenuItem | null>(null)

  const blank = (): MenuItem => ({ id: newId(), name: '', categoryId: cat !== 'all' ? cat : cats[0]?.id ?? '', price: 0, cost: 0, diet: 'veg', spice: 0, prepMin: 10, stationId: s.stations[0]?.id ?? '', available: true, description: '', modGroupIds: [], art: 'plate', tint: 'butter' })
  const fresh = useChanged(params.new)
  if (fresh) {
    if (params.new) setItem(blank())
  }

  const items = useMemo(
    () => s.menu.filter((x) => (cat === 'all' || x.categoryId === cat) && (avail === 'all' || (avail === 'on' ? x.available : !x.available)) && `${x.name} ${x.description}`.toLowerCase().includes(q.toLowerCase())),
    [s.menu, cat, avail, q],
  )
  const off = s.menu.filter((x) => !x.available).length
  const delCat = s.categories.find((x) => x.id === catDelete)

  return (
    <Screen title="Menu" back="More" sub={`${s.menu.length} dishes · ${s.categories.length} categories${off ? ` · ${off} unavailable` : ''}`}>
      <Segmented label="Menu" block value={view} onChange={setView} items={[{ value: 'items', label: 'Dishes', count: s.menu.length }, { value: 'modifiers', label: 'Options', count: s.modGroups.length }, { value: 'stations', label: 'Stations', count: s.stations.length }]} />

      {view === 'items' && (
        <>
          <Button label="Add dish" variant="primary" icon={(p) => <Plus {...p} />} block onPress={() => setItem(blank())} />
          <Section title="Categories" action={<Button label="Edit categories" variant="ghost" size="sm" icon={(p) => <ListOrdered {...p} />} onPress={() => setCats$(true)} />}>
            <Segmented label="Categories" value={cat} onChange={setCat} items={[{ value: 'all', label: 'All dishes', count: s.menu.length }, ...cats.map((x) => ({ value: x.id, label: x.name, count: s.menu.filter((d) => d.categoryId === x.id).length }))]} />
          </Section>
          <SearchInput value={q} onChange={setQ} placeholder="Search dishes" />
          <Segmented label="Availability" value={avail} onChange={setAvail} items={[{ value: 'all', label: 'All' }, { value: 'on', label: 'Available' }, { value: 'off', label: 'Unavailable', count: off }]} />
          {items.length === 0 ? (
            <Empty art="plate" title="No dishes here yet." body={q ? `Nothing matches “${q}”.` : 'Add the first dish to this category. It appears on guest phones as soon as you save.'} action={<Button label="Add dish" variant="secondary" icon={(p) => <Plus {...p} />} onPress={() => setItem(blank())} />} />
          ) : (
            <ListCard>
              {items.map((x, i) => (
                <Row
                  key={x.id}
                  last={i === items.length - 1}
                  minHeight={72}
                  chevron={false}
                  accessibilityLabel={`Edit ${x.name}`}
                  onPress={() => setItem(x)}
                  left={<Thumb art={x.art} tint={x.tint} />}
                  title={
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Diet veg={x.diet === 'veg'} />
                      <T v="bodySM" c={x.available ? 'ink' : 'ink-muted'} numberOfLines={1} style={{ flexShrink: 1 }}>{x.name}</T>
                      {x.spice > 0 && <Spice level={x.spice} />}
                    </View>
                  }
                  sub={`${s.stations.find((st) => st.id === x.stationId)?.name ?? ''} · ${x.prepMin} min`}
                  right={
                    <View style={{ alignItems: 'flex-end', gap: 6 }}>
                      <T v="numeric" tabular c={x.available ? 'ink' : 'ink-muted'}>{m(x.price)}</T>
                      <Switch label={`${x.name} available`} value={x.available} onChange={() => { toggleAvailable(x.id); toast(`${x.name} ${x.available ? 'marked unavailable' : 'back on the menu'}.`) }} />
                    </View>
                  }
                />
              ))}
            </ListCard>
          )}
        </>
      )}

      {view === 'modifiers' && (
        <>
          <Button label="Add option group" variant="primary" icon={(p) => <Plus {...p} />} block onPress={() => setGroup({ id: newId(), name: '', min: 0, max: 1, options: [{ id: newId(), name: '', price: 0 }] })} />
          {s.modGroups.length === 0 ? <Empty art="plate" title="No option groups yet." body="Add options such as momo style or heat. Prices add to the dish price." /> : null}
          {s.modGroups.map((g) => (
            <Card key={g.id} title={g.name} sub={`${g.min ? 'Required' : 'Optional'}, up to ${g.max} · used on ${s.menu.filter((x) => x.modGroupIds.includes(g.id)).length} dishes`} action={<Button label="Edit" variant="ghost" size="sm" icon={(p) => <Pencil {...p} />} onPress={() => setGroup(g)} />}>
              {g.options.map((o, i) => (
                <Row key={o.id} last={i === g.options.length - 1} minHeight={44} title={o.name} right={<T v="bodyS" tabular c="ink-muted">{o.price ? `+${m(o.price)}` : 'No charge'}</T>} />
              ))}
            </Card>
          ))}
        </>
      )}

      {view === 'stations' && (
        <Section title="Kitchen stations">
          <T v="bodyS" c="ink-muted">Ticket heads turn amber after the first time and red after the second, on the kitchen screen.</T>
          {s.stations.map((st) => (
            <Card key={st.id} title={st.name} sub={`${s.menu.filter((x) => x.stationId === st.id).length} dishes`}>
              <View style={{ gap: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <T v="bodySM">Amber after, min</T>
                  <Stepper label={`${st.name} amber after, minutes`} value={st.warnMin} min={1} max={120} onChange={(v) => { updateStation(st.id, v, st.lateMin); toast(`${st.name} timers saved.`) }} />
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <T v="bodySM">Red after, min</T>
                  <Stepper label={`${st.name} red after, minutes`} value={st.lateMin} min={1} max={240} onChange={(v) => { updateStation(st.id, st.warnMin, v); toast(`${st.name} timers saved.`) }} />
                </View>
              </View>
            </Card>
          ))}
        </Section>
      )}

      <ItemSheet item={item} onClose={() => setItem(null)} onDelete={setItemDelete} />
      <GroupSheet group={group} onClose={() => setGroup(null)} />
      <CategoriesSheet open={cats$} onClose={() => setCats$(false)} onDelete={(x) => setCatDelete(x.id)} />
      <ConfirmSheet open={!!delCat} onClose={() => setCatDelete(null)} title={`Delete ${delCat?.name}?`} body={`This also removes its ${s.menu.filter((x) => x.categoryId === delCat?.id).length} dishes from every menu. Past bills keep their lines.`} confirm="Delete category" danger onConfirm={() => { if (delCat) { deleteCategory(delCat.id); setCat('all'); toast(`${delCat.name} deleted.`) } }} />
      <ConfirmSheet open={!!itemDelete} onClose={() => setItemDelete(null)} title={`Delete ${itemDelete?.name}?`} body="It leaves guest menus and the order screen at once. Past bills keep their lines. To hide it for a while, mark it unavailable instead." confirm="Delete dish" danger onConfirm={() => { if (itemDelete) { deleteItem(itemDelete.id); toast(`${itemDelete.name} deleted.`); setItem(null) } }} />
    </Screen>
  )
}
