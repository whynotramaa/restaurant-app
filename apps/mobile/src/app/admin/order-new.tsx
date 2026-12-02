import { useMemo, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { ChevronUp, ShoppingBag, Trash2 } from '@/components/icons'
import { computeBill } from '@resto/domain'
import { channelLabel, placeOrder, useStore } from '@resto/core'
import type { Channel, MenuItem } from '@resto/core'
import { Button, Chip, Diet, Empty, IconButton, Input, Press, Screen, SearchInput, Segmented, Select, Sheet, Spice, Stepper, T, toast } from '@/components'
import { useTheme } from '@/theme'
import { useMoney } from '@/lib/money'
import { ItemSheet, type Picked } from '@/views/admin/orders/item-sheet'

type CartLine = { key: string; itemId: string; name: string; price: number; qty: number; mods?: string; extra: number; note?: string; course: number }

export default function OrderNew() {
  const s = useStore()
  const { c } = useTheme()
  const { m } = useMoney()
  const { table } = useLocalSearchParams<{ table?: string }>()
  const [channel, setChannel] = useState<Channel>(table ? 'dine_in' : 'counter')
  const [tableId, setTableId] = useState(table ?? '')
  const [name, setName] = useState('')
  const [guests, setGuests] = useState(2)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('all')
  const [cart, setCart] = useState<CartLine[]>([])
  const [pick, setPick] = useState<MenuItem | null>(null)
  const [cartOpen, setCartOpen] = useState(false)

  const items = useMemo(() => s.menu.filter((x) => (cat === 'all' || x.categoryId === cat) && x.name.toLowerCase().includes(q.toLowerCase())), [s.menu, cat, q])
  const tables = s.tables.filter((t) => ['free', 'seated', 'ordered', 'served', 'bill_requested'].includes(t.state))
  const totals = computeBill(cart.map((l) => ({ unitPrice: l.price, qty: l.qty })), { serviceChargeBps: channel === 'dine_in' ? s.settings.serviceChargeBps : 0, taxBps: s.settings.taxBps, taxOnServiceCharge: false, roundTo: s.settings.roundTo })
  const count = cart.reduce((a, l) => a + l.qty, 0)
  const valid = cart.length > 0 && (channel !== 'dine_in' || !!tableId)

  const add = (p: Picked) => {
    const key = `${p.item.id}|${p.mods ?? ''}|${p.note ?? ''}|${p.course}`
    setCart((cur) => {
      const hit = cur.find((l) => l.key === key)
      if (hit) return cur.map((l) => (l === hit ? { ...l, qty: l.qty + p.qty } : l))
      return [...cur, { key, itemId: p.item.id, name: p.item.name, price: p.item.price + p.extra, qty: p.qty, mods: p.mods, extra: p.extra, note: p.note, course: p.course }]
    })
  }
  const setQty = (key: string, qty: number) => setCart((cur) => cur.map((l) => (l.key === key ? { ...l, qty } : l)).filter((l) => l.qty > 0))

  const send = () => {
    if (!valid) return
    const no = placeOrder({
      channel,
      tableId: channel === 'dine_in' ? tableId : undefined,
      name: name.trim() || undefined,
      guests: channel === 'dine_in' ? guests : undefined,
      lines: cart.map((l) => ({ itemId: l.itemId, qty: l.qty, mods: l.mods, extra: l.extra, note: l.note, course: l.course })),
    })
    toast(`Order #${no} sent to the kitchen.`)
    router.back()
  }

  return (
    <Screen
      back="Orders"
      title="New order"
      sub="Pick the channel, add dishes, then send it to the kitchen. Later courses wait until you send them."
      footer={
        <Press onPress={() => setCartOpen(true)} accessibilityLabel={`Open order, ${count} items, ${m(totals.total)}`} style={{ minHeight: 56, borderRadius: 28, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c['surface-2'], borderWidth: 1, borderColor: c.line }}>
          <ShoppingBag size={20} color={c.ink} />
          <T v="body" style={{ flex: 1 }}>{count ? `${count} ${count === 1 ? 'item' : 'items'}` : 'Nothing added yet'}</T>
          <T v="numeric" tabular>{m(totals.total)}</T>
          <ChevronUp size={18} color={c['ink-muted']} />
        </Press>
      }
    >
      <Segmented label="Channel" block value={channel} onChange={setChannel} items={(['dine_in', 'counter', 'takeaway', 'phone'] as const).map((x) => ({ value: x, label: channelLabel(x) }))} />
      {channel === 'dine_in' ? (
        <View style={{ gap: 12 }}>
          <Select label="Table" value={tableId} placeholder="Choose a table" onChange={setTableId} options={tables.map((t) => ({ value: t.id, label: `Table ${t.label}`, sub: t.state === 'free' ? 'free' : `${t.guests ?? 0} guests` }))} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T v="bodySM">Guests</T>
            <Stepper label="Guests" value={guests} onChange={setGuests} min={1} max={30} />
          </View>
        </View>
      ) : (
        <Input value={name} onChangeText={setName} placeholder={channel === 'phone' ? 'Caller name' : 'Guest name (optional)'} accessibilityLabel="Guest name" />
      )}
      <SearchInput value={q} onChange={setQ} placeholder="Search the menu" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 16 }} accessibilityLabel="Category">
        <Chip label="All" selected={cat === 'all'} onPress={() => setCat('all')} />
        {[...s.categories].sort((a, b) => a.order - b.order).map((x) => <Chip key={x.id} label={x.name} selected={cat === x.id} onPress={() => setCat(x.id)} />)}
      </ScrollView>
      <View>
        {items.map((x, i) => (
          <Press key={x.id} disabled={!x.available} scale={0.99} onPress={() => setPick(x)} accessibilityLabel={`Add ${x.name}, ${m(x.price)}${x.available ? '' : ', unavailable'}`} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: i === items.length - 1 ? 0 : 1, borderBottomColor: c.line, opacity: x.available ? 1 : 0.45 }}>
            <Diet veg={x.diet === 'veg'} />
            <View style={{ flex: 1, gap: 2 }}>
              <T v="bodySM" numberOfLines={2}>{x.name}</T>
              {!x.available ? <T v="caption" c="ink-muted">Unavailable</T> : null}
            </View>
            {x.spice > 0 ? <Spice level={x.spice} /> : null}
            <T v="bodySM" tabular c={x.available ? 'ink' : 'ink-muted'}>{m(x.price)}</T>
          </Press>
        ))}
        {items.length === 0 ? <T v="bodyS" c="ink-muted">Nothing matches “{q}”.</T> : null}
      </View>

      <ItemSheet item={pick} onClose={() => setPick(null)} onAdd={add} />

      <Sheet
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title="This order"
        sub={`${count} items`}
        footer={
          <>
            <T v="caption" c="ink-muted">{channel === 'dine_in' ? `Includes ${s.settings.serviceChargeBps / 100}% service charge.` : 'No service charge on counter, takeaway and phone orders.'}</T>
            {channel === 'dine_in' && !tableId ? <T v="caption" c="danger">Choose a table first.</T> : null}
            <Button variant="primary" size="lg" block disabled={!valid} label={`Send to kitchen${count ? ` · ${m(totals.total)}` : ''}`} onPress={send} />
          </>
        }
      >
        {cart.length === 0 ? <Empty art="plate" title="Nothing added yet." body="Tap a dish to add it. Dishes with options ask before adding." /> : null}
        {cart.map((l) => (
          <View key={l.key} style={{ gap: 8, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: c.line }}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="bodySM">{l.name}</T>
                <T v="caption" c="ink-muted">{m(l.price)}{l.mods ? ` · ${l.mods}` : ''}{l.course > 1 ? ` · Course ${l.course}` : ''}{l.note ? ` · ${l.note}` : ''}</T>
              </View>
              <T v="numeric" tabular>{m(l.price * l.qty)}</T>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Stepper label={`Quantity of ${l.name}`} value={l.qty} onChange={(v) => setQty(l.key, v)} min={1} />
              <IconButton label={`Remove ${l.name}`} icon={(p) => <Trash2 {...p} />} onPress={() => setQty(l.key, 0)} />
            </View>
          </View>
        ))}
        {cart.length > 0 ? (
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="bodyS" c="ink-muted">Subtotal</T><T v="bodyS" tabular>{m(totals.subtotal)}</T></View>
            {totals.serviceCharge > 0 ? <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="bodyS" c="ink-muted">Service charge</T><T v="bodyS" tabular>{m(totals.serviceCharge)}</T></View> : null}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="numeric">Total</T><T v="numeric" tabular>{m(totals.total)}</T></View>
          </View>
        ) : null}
      </Sheet>
    </Screen>
  )
}
