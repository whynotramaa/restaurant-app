import { useState } from 'react'
import { View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { PackageCheck, Pencil, Plus, Send, Truck, X } from '@/components/icons'
import { newId } from '@resto/domain'
import { cancelPO, createPO, fmtDate, receivePO, toOrder, sendPO, symbolFor, toPaisa, toRupees, upsertSupplier, useStore, type POStatus, type PurchaseOrder, type StockItem, type Supplier } from '@resto/core'
import { Button, ConfirmSheet, Empty, Field, IconButton, Input, ListCard, MoneyInput, Row, Screen, Section, Segmented, Select, Sheet, Status, Switch, T, toast } from '@/components'
import { useTheme } from '@/theme'
import { useMoney } from '@/lib/money'
import { useChanged } from '@/lib/hooks'

const ST: Record<POStatus, [string, string]> = { draft: ['Draft', 'ink-muted'], sent: ['Sent', 'pop-sky'], partly_received: ['Part received', 'pop-butter'], received: ['Received', 'success'], cancelled: ['Cancelled', 'danger'] }
const dec = (v: string) => v.replace(/[^0-9.]/g, '')
const poValue = (po: PurchaseOrder) => po.lines.reduce((a, l) => a + Math.round(l.qty * l.cost), 0)

export default function Purchasing() {
  const s = useStore()
  const { c } = useTheme()
  const { m } = useMoney()
  const params = useLocalSearchParams<{ new?: string }>()
  const [view, setView] = useState<'buy' | 'orders' | 'suppliers'>('orders')
  const [creating, setCreating] = useState(false)
  const [detail, setDetail] = useState<string | null>(null)
  const [receiving, setReceiving] = useState<PurchaseOrder | null>(null)
  const [cancelling, setCancelling] = useState<PurchaseOrder | null>(null)
  const [supplier, setSupplier] = useState<Supplier | null>(null)
  const fresh = useChanged(params.new)
  if (fresh) {
    if (params.new) setCreating(true)
  }
  const need = toOrder(s)
  const openPOs = s.pos.filter((p) => ['draft', 'sent', 'partly_received'].includes(p.status))
  const supName = (id: string) => s.suppliers.find((x) => x.id === id)?.name
  const po = s.pos.find((p) => p.id === detail) ?? null
  const bySupplier = new Map<string, StockItem[]>()
  need.forEach((i) => bySupplier.set(i.supplierId, [...(bySupplier.get(i.supplierId) ?? []), i]))

  const makeFromLow = (send: boolean) => {
    if (!bySupplier.size) return toast('Everything here is already on an open purchase order.')
    bySupplier.forEach((items, sup) => createPO(sup, items.map((i) => ({ stockId: i.id, qty: +(i.par - i.onHand).toFixed(2), cost: i.cost })), send))
    toast(send ? `${bySupplier.size} purchase orders emailed to suppliers.` : `${bySupplier.size} draft purchase orders made. Review and send them from here.`)
    setView('orders')
  }

  return (
    <Screen title="Purchasing" back="More" sub={`${openPOs.length} open ${openPOs.length === 1 ? 'order' : 'orders'} · ${m(openPOs.reduce((a, p) => a + poValue(p), 0))}`}>
      {view === 'suppliers' ? (
        <Button label="Add supplier" variant="primary" icon={(p) => <Plus {...p} />} block onPress={() => setSupplier({ id: newId(), name: '', contact: '', phone: '', email: '', termsDays: 15, supplies: '' })} />
      ) : (
        <Button label="New purchase order" variant="primary" icon={(p) => <Plus {...p} />} block onPress={() => setCreating(true)} />
      )}
      <Segmented label="Purchasing" value={view} onChange={setView} items={[{ value: 'buy', label: 'To buy', count: need.length }, { value: 'orders', label: 'Purchase orders', count: s.pos.length }, { value: 'suppliers', label: 'Suppliers', count: s.suppliers.length }]} />

      {view === 'buy' &&
        (need.length === 0 ? (
          <Empty icon={(p) => <Truck {...p} />} title="Nothing to buy." body="Items below their minimum appear here with a quantity to bring them back to par. Items already on an open order are left out." />
        ) : (
          <>
            {[...bySupplier.entries()].map(([sup, items]) => (
              <Section key={sup} title={supName(sup) ?? 'Supplier'}>
                <ListCard>
                  {items.map((i, k) => {
                    const need = +(i.par - i.onHand).toFixed(2)
                    return <Row key={i.id} last={k === items.length - 1} title={i.name} meta={<T v="caption" tabular c="danger">{i.onHand} {i.unit} on hand</T>} right={<View style={{ alignItems: 'flex-end' }}><T v="numeric" tabular>{need} {i.unit}</T><T v="caption" tabular c="ink-muted">{m(Math.round(need * i.cost))}</T></View>} />
                  })}
                </ListCard>
              </Section>
            ))}
            <T v="bodyS" c="ink-muted">One purchase order is made per supplier. Sending emails it to the supplier. A draft waits here until you send it.</T>
            <View style={{ gap: 10 }}>
              <Button label="Send to suppliers" variant="primary" icon={(p) => <Send {...p} />} block onPress={() => makeFromLow(true)} />
              <Button label="Save as drafts" variant="secondary" block onPress={() => makeFromLow(false)} />
            </View>
          </>
        ))}

      {view === 'orders' &&
        (s.pos.length === 0 ? (
          <Empty icon={(p) => <Truck {...p} />} title="No purchase orders yet." body="Make one here, or from the To buy list on the Stock page." />
        ) : (
          <ListCard>
            {s.pos.map((p, k) => (
              <Row
                key={p.id}
                last={k === s.pos.length - 1}
                minHeight={72}
                accessibilityLabel={`Open PO-${p.no}`}
                onPress={() => setDetail(p.id)}
                title={`PO-${p.no} · ${supName(p.supplierId) ?? ''}`}
                sub={p.lines.map((l) => s.stock.find((i) => i.id === l.stockId)?.name).filter(Boolean).join(', ')}
                meta={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 }}><Status token={ST[p.status][1]} size="sm">{ST[p.status][0]}</Status><T v="caption" c="ink-muted">Expected {fmtDate(p.expectedAt)}</T></View>}
                right={<T v="numeric" tabular c={p.status === 'cancelled' ? 'ink-muted' : 'ink'}>{m(poValue(p))}</T>}
              />
            ))}
          </ListCard>
        ))}

      {view === 'suppliers' && (
        <ListCard>
          {s.suppliers.map((x, k) => (
            <Row
              key={x.id}
              last={k === s.suppliers.length - 1}
              minHeight={80}
              chevron={false}
              accessibilityLabel={`Edit ${x.name}`}
              onPress={() => setSupplier(x)}
              title={x.name}
              sub={x.supplies}
              meta={<T v="caption" c="ink-muted">{[x.contact, x.phone, x.email].filter(Boolean).join(' · ')}</T>}
              right={<View style={{ alignItems: 'flex-end', gap: 4 }}><T v="bodyS" tabular>{x.termsDays} days</T><Pencil size={16} color={c['ink-muted']} /></View>}
            />
          ))}
        </ListCard>
      )}

      <NewPO open={creating} onClose={() => setCreating(false)} />
      <Sheet open={!!po} onClose={() => setDetail(null)} title={po ? `PO-${po.no}` : undefined} sub={po ? `${supName(po.supplierId) ?? ''} · expected ${fmtDate(po.expectedAt)}` : undefined}
        footer={
          po && (po.status === 'draft' || po.status === 'sent' || po.status === 'partly_received') ? (
            <View style={{ gap: 10 }}>
              {po.status === 'draft' ? <Button label="Send to supplier" variant="primary" icon={(p) => <Send {...p} />} block onPress={() => { sendPO(po.id); toast(`PO-${po.no} emailed to ${supName(po.supplierId)}.`) }} /> : null}
              {po.status !== 'draft' ? <Button label="Receive stock" variant="primary" icon={(p) => <PackageCheck {...p} />} block onPress={() => { setDetail(null); setReceiving(po) }} /> : null}
              {po.status !== 'partly_received' ? <Button label="Cancel order" variant="danger" block onPress={() => { setDetail(null); setCancelling(po) }} /> : null}
            </View>
          ) : undefined
        }
      >
        {po && (
          <>
            <Status token={ST[po.status][1]}>{ST[po.status][0]}</Status>
            <View>
              {po.lines.map((l, k) => {
                const it = s.stock.find((i) => i.id === l.stockId)
                return <Row key={l.stockId} last={k === po.lines.length - 1} title={it?.name ?? 'Removed item'} sub={`${l.qty} ${it?.unit ?? ''} at ${m(l.cost)} each${l.received ? ` · ${l.received} in` : ''}`} right={<T v="numeric" tabular>{m(Math.round(l.qty * l.cost))}</T>} />
              })}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T v="bodySM">Total</T>
              <T v="numeric" tabular>{m(poValue(po))}</T>
            </View>
          </>
        )}
      </Sheet>
      <ReceiveSheet po={receiving} onClose={() => setReceiving(null)} />
      <SupplierSheet sup={supplier} onClose={() => setSupplier(null)} />
      <ConfirmSheet open={!!cancelling} onClose={() => setCancelling(null)} title={`Cancel PO-${cancelling?.no}?`} body={cancelling?.status === 'sent' ? 'The supplier already has this order. Call them too.' : 'The draft is kept as cancelled for the record.'} confirm="Cancel order" keepLabel="Keep order" danger onConfirm={() => { if (cancelling) { cancelPO(cancelling.id); toast(`PO-${cancelling.no} cancelled.`) } }} />
    </Screen>
  )
}

type Draft = { key: string; stockId: string; qty: string; cost: string }

function NewPO({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore()
  const { m } = useMoney()
  const [sup, setSup] = useState('')
  const [lines, setLines] = useState<Draft[]>([])
  const fresh = useChanged(open)
  if (fresh && open) {
    setSup(s.suppliers[0]?.id ?? '')
    setLines([])
  }
  const items = s.stock.filter((i) => i.supplierId === sup)
  const total = lines.reduce((a, l) => a + Math.round(Number(l.qty || 0) * toPaisa(l.cost || 0)), 0)
  const valid = lines.length > 0 && lines.every((l) => l.stockId && Number(l.qty) > 0)
  const addLine = () => {
    const i = items.find((x) => !lines.some((l) => l.stockId === x.id)) ?? items[0]
    setLines([...lines, { key: newId(), stockId: i?.id ?? '', qty: i ? String(+Math.max(i.par - i.onHand, 1).toFixed(2)) : '', cost: i ? String(toRupees(i.cost)) : '' }])
  }
  const make = (send: boolean) => {
    createPO(sup, lines.map((l) => ({ stockId: l.stockId, qty: Number(l.qty), cost: toPaisa(l.cost || 0) })), send)
    toast(send ? `Order emailed to ${s.suppliers.find((x) => x.id === sup)?.name}.` : 'Draft saved.')
    onClose()
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="New purchase order"
      sub="Sending emails the order to the supplier. A draft waits here until you send it."
      footer={
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="bodySM">Total</T>
            <T v="numeric" tabular>{m(total)}</T>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Button label="Save draft" variant="secondary" block disabled={!valid} onPress={() => make(false)} /></View>
            <View style={{ flex: 1 }}><Button label="Send to supplier" variant="primary" icon={(p) => <Send {...p} />} block disabled={!valid} onPress={() => make(true)} /></View>
          </View>
        </View>
      }
    >
      <Field label="Supplier"><Select label="Supplier" value={sup} onChange={(v) => { setSup(v); setLines([]) }} options={s.suppliers.map((x) => ({ value: x.id, label: x.name }))} /></Field>
      <Field label="Items">
        <View style={{ gap: 16 }}>
          {lines.length === 0 && <T v="bodyS" c="ink-muted">Add the items you want from this supplier.</T>}
          {lines.map((l, k) => {
            const it = s.stock.find((i) => i.id === l.stockId)
            return (
              <View key={l.key} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Select label={`Item ${k + 1}`} value={l.stockId} onChange={(v) => { const i = s.stock.find((x) => x.id === v); setLines(lines.map((x) => (x.key === l.key ? { ...x, stockId: v, cost: i ? String(toRupees(i.cost)) : x.cost } : x))) }} options={items.map((i) => ({ value: i.id, label: i.name }))} />
                  </View>
                  <IconButton icon={(p) => <X {...p} />} label={`Remove item ${k + 1}`} onPress={() => setLines(lines.filter((x) => x.key !== l.key))} />
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}><Input value={l.qty} onChangeText={(v) => setLines(lines.map((x) => (x.key === l.key ? { ...x, qty: dec(v) } : x)))} prefix={it?.unit} keyboardType="decimal-pad" inputMode="decimal" accessibilityLabel={`Quantity of item ${k + 1}`} /></View>
                  <View style={{ flex: 1 }}><MoneyInput label={`Cost of item ${k + 1}`} value={l.cost} onChange={(v) => setLines(lines.map((x) => (x.key === l.key ? { ...x, cost: v } : x)))} symbol={symbolFor(s)} /></View>
                </View>
              </View>
            )
          })}
          <Button label="Add item" variant="ghost" size="sm" icon={(p) => <Plus {...p} />} disabled={items.length === 0} onPress={addLine} />
        </View>
      </Field>
    </Sheet>
  )
}

function ReceiveSheet({ po, onClose }: { po: PurchaseOrder | null; onClose: () => void }) {
  const s = useStore()
  const { m } = useMoney()
  const [got, setGot] = useState<Record<string, string>>({})
  const [bill, setBill] = useState(true)
  const fresh = useChanged(po)
  if (fresh) {
    if (po) {
      setGot(Object.fromEntries(po.lines.map((l) => [l.stockId, String(+(l.qty - l.received).toFixed(2))])))
      setBill(true)
    }
  }
  const take = (l: PurchaseOrder['lines'][number]) => Math.min(Number(got[l.stockId]) || 0, +(l.qty - l.received).toFixed(2))
  const value = po ? po.lines.reduce((a, l) => a + Math.round(take(l) * l.cost), 0) : 0
  return (
    <Sheet
      open={!!po}
      onClose={onClose}
      title={`Receive PO-${po?.no}`}
      sub="Enter what actually came in. Anything short stays open on the order."
      footer={
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <T v="bodySM" style={{ flex: 1 }}>Add the supplier&apos;s bill to To pay</T>
            <Switch label="Create a bill to pay" value={bill} onChange={setBill} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="Cancel" variant="ghost" onPress={onClose} />
            <View style={{ flex: 1 }}>
              <Button
                label={`Receive ${m(value)}`}
                variant="primary"
                block
                disabled={value === 0}
                onPress={() => {
                  if (!po) return
                  receivePO(po.id, Object.fromEntries(po.lines.map((l) => [l.stockId, take(l)])), bill)
                  toast(`Stock received${bill ? ` and ${m(value)} added to To pay` : ''}.`)
                  onClose()
                }}
              />
            </View>
          </View>
        </View>
      }
    >
      {po?.lines.map((l) => {
        const it = s.stock.find((i) => i.id === l.stockId)
        const left = +(l.qty - l.received).toFixed(2)
        return (
          <Field key={l.stockId} label={it?.name ?? 'Removed item'} help={`Ordered ${l.qty} ${it?.unit ?? ''}${l.received ? `, ${l.received} already in` : ''} · ${m(l.cost)} each`}>
            <Input value={got[l.stockId] ?? ''} editable={left > 0} prefix={it?.unit} onChangeText={(v) => setGot({ ...got, [l.stockId]: dec(v) })} keyboardType="decimal-pad" inputMode="decimal" accessibilityLabel={`Received ${it?.name}`} />
          </Field>
        )
      })}
    </Sheet>
  )
}

function SupplierSheet({ sup, onClose }: { sup: Supplier | null; onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState<Supplier | null>(sup)
  const [terms, setTerms] = useState('')
  const fresh = useChanged(sup)
  if (fresh) {
    setF(sup)
    setTerms(sup ? String(sup.termsDays) : '')
  }
  const isNew = !!sup && !s.suppliers.some((x) => x.id === sup.id)
  const valid = !!f && f.name.trim().length > 0 && f.email.trim().length > 0
  return (
    <Sheet
      open={!!sup}
      onClose={onClose}
      title={isNew ? 'Add a supplier' : `Edit ${sup?.name}`}
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Button label="Cancel" variant="ghost" block onPress={onClose} /></View>
          <View style={{ flex: 1 }}>
            <Button label="Save supplier" variant="primary" block disabled={!valid} onPress={() => { if (!f) return; upsertSupplier({ ...f, name: f.name.trim(), termsDays: Number(terms) || 0 }); toast(`${f.name.trim()} saved.`); onClose() }} />
          </View>
        </View>
      }
    >
      {f && (
        <>
          <Field label="Business name"><Input value={f.name} onChangeText={(v) => setF({ ...f, name: v })} accessibilityLabel="Business name" /></Field>
          <Field label="Contact person"><Input value={f.contact} onChangeText={(v) => setF({ ...f, contact: v })} accessibilityLabel="Contact person" /></Field>
          <Field label="Phone"><Input value={f.phone} onChangeText={(v) => setF({ ...f, phone: v })} keyboardType="phone-pad" accessibilityLabel="Phone" /></Field>
          <Field label="Email for orders"><Input value={f.email} onChangeText={(v) => setF({ ...f, email: v })} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} accessibilityLabel="Email for orders" /></Field>
          <Field label="Payment terms, days" help="Sets the due date on their bills."><Input value={terms} onChangeText={(v) => setTerms(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" accessibilityLabel="Payment terms, days" /></Field>
          <Field label="What they supply"><Input value={f.supplies} onChangeText={(v) => setF({ ...f, supplies: v })} placeholder="Vegetables, herbs, fruit" accessibilityLabel="What they supply" /></Field>
        </>
      )}
    </Sheet>
  )
}
