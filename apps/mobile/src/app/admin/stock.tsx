import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { ClipboardCheck, Package, PackageMinus, Plus, Scale, ShoppingCart, TriangleAlert } from '@/components/icons'
import { newId } from '@resto/domain'
import { createPO, deleteStock, fmtDate, fmtDateTime, lowStock, since, toOrder, useStore, type StockItem } from '@resto/core'
import { Button, Card, ConfirmSheet, Empty, Grid, ListCard, Pill, Press, Row, Screen, SearchInput, Segmented, Stat, T, toast } from '@/components'
import { useTheme } from '@/theme'
import { useMoney } from '@/lib/money'
import { useNow } from '@/lib/hooks'
import { StockSheet } from '@/views/admin/stock/stock-sheet'
import { WasteSheet } from '@/views/admin/stock/waste-sheet'
import { CountScreen } from '@/views/admin/stock/count-screen'

export default function Stock() {
  const s = useStore()
  const now = useNow()
  const { c } = useTheme()
  const { m } = useMoney()
  const [view, setView] = useState<'levels' | 'low' | 'waste' | 'counts'>('levels')
  const [group, setGroup] = useState('all')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<StockItem | null>(null)
  const [removing, setRemoving] = useState<StockItem | null>(null)
  const [waste, setWaste] = useState<string | null>(null)
  const [counting, setCounting] = useState(false)
  const groups = [...new Set(s.stock.map((i) => i.group))]
  const low = lowStock(s)
  const value = s.stock.reduce((a, i) => a + Math.round(i.onHand * i.cost), 0)
  const weekAgo = now - 7 * 86_400_000
  const wasteWeek = s.waste.filter((w) => new Date(w.at).getTime() > weekAgo)
  const wasteWeekCost = wasteWeek.reduce((a, w) => a + Math.round(w.qty * (s.stock.find((i) => i.id === w.stockId)?.cost ?? 0)), 0)
  const list = useMemo(() => {
    const isLow = (i: StockItem) => i.onHand < i.min
    return s.stock
      .filter((i) => (group === 'all' || i.group === group) && i.name.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => Number(isLow(b)) - Number(isLow(a)))
  }, [s.stock, group, q])
  const supplier = (id: string) => s.suppliers.find((x) => x.id === id)?.name

  const orderLow = () => {
    const bySupplier = new Map<string, StockItem[]>()
    toOrder(s).forEach((i) => bySupplier.set(i.supplierId, [...(bySupplier.get(i.supplierId) ?? []), i]))
    if (!bySupplier.size) return toast('Everything here is already on an open purchase order.')
    bySupplier.forEach((items, sup) => createPO(sup, items.map((i) => ({ stockId: i.id, qty: +(i.par - i.onHand).toFixed(2), cost: i.cost })), false))
    toast(`${bySupplier.size} draft purchase orders made. Review and send them from Purchasing.`)
  }

  if (counting) return <CountScreen onClose={() => setCounting(false)} />

  return (
    <Screen title="Stock" back="More" sub="Shelves, low items, thrown away and counts.">
      <View style={{ gap: 10 }}>
        <Button label="Add stock item" variant="primary" icon={(p) => <Plus {...p} />} block onPress={() => setEdit({ id: newId(), name: '', unit: 'kg', group: groups[0] ?? 'Dry goods', onHand: 0, min: 0, par: 0, cost: 0, supplierId: s.suppliers[0]?.id ?? '' })} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Button label="Count stock" icon={(p) => <ClipboardCheck {...p} />} block onPress={() => setCounting(true)} /></View>
          <View style={{ flex: 1 }}><Button label="Log thrown away" icon={(p) => <PackageMinus {...p} />} block onPress={() => setWaste('')} /></View>
        </View>
      </View>

      <Grid min={150}>
        <Stat label="Stock value" value={m(value)} icon={<Package size={18} color={c['ink-muted']} />} foot={<T v="caption" c="ink-muted">{s.stock.length} items at current cost</T>} />
        <Stat label="Running low" value={String(low.length)} icon={<TriangleAlert size={18} color={low.length ? c.danger : c['ink-muted']} />} foot={<T v="caption" c={low.length ? 'danger' : 'ink-muted'}>Below their minimum</T>} />
        <Stat label="Thrown away, 7 days" value={m(wasteWeekCost)} icon={<PackageMinus size={18} color={c['ink-muted']} />} foot={<T v="caption" c="ink-muted">{wasteWeek.length} entries</T>} />
        <Stat label="Last count" value={s.counts[0] ? since(s.counts[0].at) : 'Never'} icon={<Scale size={18} color={c['ink-muted']} />} foot={<T v="caption" c="ink-muted">{s.counts[0] ? `${s.counts[0].by}, ${s.counts[0].lines.length} items` : 'Count the shelves weekly'}</T>} />
      </Grid>

      <Segmented label="Stock" value={view} onChange={setView} items={[{ value: 'levels', label: 'Levels', count: s.stock.length }, { value: 'low', label: 'To buy', count: low.length }, { value: 'waste', label: 'Thrown away', count: s.waste.length }, { value: 'counts', label: 'Counts', count: s.counts.length }]} />

      {view === 'levels' && (
        <>
          <Segmented label="Group" value={group} onChange={setGroup} items={[{ value: 'all', label: 'All groups' }, ...groups.map((g) => ({ value: g, label: g }))]} />
          <SearchInput value={q} onChange={setQ} placeholder="Search stock" />
          {list.length === 0 ? (
            <Empty icon={(p) => <Package {...p} />} title="No stock items here." body={q ? `Nothing matches “${q}”.` : 'Add a stock item to track what is on the shelf.'} />
          ) : (
            <ListCard>
              {list.map((i, k) => {
                const isLow = i.onHand < i.min
                const pct = Math.min(100, (i.onHand / Math.max(i.par, 1)) * 100)
                return (
                  <Row
                    key={i.id}
                    last={k === list.length - 1}
                    minHeight={84}
                    chevron={false}
                    accessibilityLabel={`Edit ${i.name}`}
                    onPress={() => setEdit(i)}
                    title={i.name}
                    sub={`${i.group} · ${supplier(i.supplierId) ?? ''}`}
                    meta={
                      <View style={{ gap: 6, marginTop: 4 }}>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                          <T v="bodyS" tabular c={isLow ? 'danger' : 'ink'}>{i.onHand} {i.unit}</T>
                          <T v="caption" tabular c="ink-muted">Min {i.min} {i.unit}</T>
                          <T v="caption" tabular c="ink-muted">Par {i.par} {i.unit}</T>
                          <T v="caption" tabular c="ink-muted">{m(i.cost, i.cost % 100 !== 0)} each</T>
                        </View>
                        <View accessibilityLabel={`${Math.round(pct)}% of par level`} style={{ height: 6, borderRadius: 3, backgroundColor: c['surface-3'], overflow: 'hidden' }}>
                          <View style={{ width: `${pct}%`, height: 6, backgroundColor: isLow ? c.danger : c['pop-mint'] }} />
                        </View>
                      </View>
                    }
                    right={
                      <View style={{ alignItems: 'flex-end', gap: 4 }}>
                        <T v="numeric" tabular>{m(Math.round(i.onHand * i.cost))}</T>
                        <Press onPress={() => setWaste(i.id)} accessibilityLabel={`Log ${i.name} thrown away`} hitSlop={8} style={{ width: 44, height: 36, alignItems: 'center', justifyContent: 'center' }}>
                          <PackageMinus size={18} color={c['ink-muted']} />
                        </Press>
                      </View>
                    }
                  />
                )
              })}
            </ListCard>
          )}
        </>
      )}

      {view === 'low' &&
        (low.length === 0 ? (
          <Empty icon={(p) => <Package {...p} />} title="Nothing to buy." body="Items below their minimum level appear here with a suggested quantity to bring them back to par." />
        ) : (
          <>
            <Button label="Make purchase orders" variant="ink" icon={(p) => <ShoppingCart {...p} />} block onPress={orderLow} />
            <ListCard>
              {low.map((i, k) => {
                const need = +(i.par - i.onHand).toFixed(2)
                return (
                  <Row
                    key={i.id}
                    last={k === low.length - 1}
                    title={i.name}
                    sub={supplier(i.supplierId)}
                    meta={<T v="caption" tabular c="danger">{i.onHand} {i.unit} on hand</T>}
                    right={
                      <View style={{ alignItems: 'flex-end' }}>
                        <T v="numeric" tabular>{need} {i.unit}</T>
                        <T v="caption" tabular c="ink-muted">{m(Math.round(need * i.cost))}</T>
                      </View>
                    }
                  />
                )
              })}
            </ListCard>
            <T v="bodyS" c="ink-muted">Purchase orders are made as drafts, one per supplier. Check and send them from Purchasing.</T>
            <Button label="Open Purchasing" variant="ghost" onPress={() => router.push('/admin/purchasing')} />
          </>
        ))}

      {view === 'waste' &&
        (s.waste.length === 0 ? (
          <Empty icon={(p) => <PackageMinus {...p} />} title="Nothing thrown away." body="Log it when something is thrown away. Stock goes down and the cost shows here." action={<Button label="Log thrown away" variant="secondary" onPress={() => setWaste('')} />} />
        ) : (
          <ListCard>
            {s.waste.map((w, k) => {
              const i = s.stock.find((x) => x.id === w.stockId)
              return (
                <Row
                  key={w.id}
                  last={k === s.waste.length - 1}
                  minHeight={72}
                  title={i?.name ?? 'Removed item'}
                  sub={`${w.by} · ${fmtDateTime(w.at)}`}
                  meta={<View style={{ marginTop: 4 }}><Pill>{w.reason}</Pill></View>}
                  right={
                    <View style={{ alignItems: 'flex-end' }}>
                      <T v="numeric" tabular>{w.qty} {i?.unit}</T>
                      <T v="caption" tabular c="danger">{m(Math.round(w.qty * (i?.cost ?? 0)))}</T>
                    </View>
                  }
                />
              )
            })}
          </ListCard>
        ))}

      {view === 'counts' &&
        (s.counts.length === 0 ? (
          <Empty icon={(p) => <Scale {...p} />} title="No counts yet." action={<Button label="Count stock" variant="secondary" onPress={() => setCounting(true)} />} />
        ) : (
          <Card padded={false}>
            <View style={{ paddingHorizontal: 20 }}>
              {s.counts.map((ct, k) => {
                const diff = ct.lines.reduce((a, l) => a + Math.round((l.counted - l.expected) * (s.stock.find((i) => i.id === l.stockId)?.cost ?? 0)), 0)
                return (
                  <Row
                    key={ct.id}
                    last={k === s.counts.length - 1}
                    minHeight={72}
                    title={fmtDate(ct.at)}
                    sub={`${ct.by} · ${ct.lines.length} items · ${ct.lines.filter((l) => l.counted !== l.expected).length} differences`}
                    right={<T v="numeric" tabular c={diff < 0 ? 'danger' : diff > 0 ? 'success' : 'ink-muted'}>{diff === 0 ? 'None' : m(diff)}</T>}
                  />
                )
              })}
            </View>
          </Card>
        ))}

      <StockSheet item={edit} onClose={() => setEdit(null)} onDelete={setRemoving} />
      <WasteSheet stockId={waste} onClose={() => setWaste(null)} />
      <ConfirmSheet open={!!removing} onClose={() => setRemoving(null)} title={`Remove ${removing?.name}?`} body="Recipes and purchase orders that use it keep their history." confirm="Remove item" danger onConfirm={() => { if (removing) { deleteStock(removing.id); toast(`${removing.name} removed.`); setEdit(null) } }} />
    </Screen>
  )
}
