import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { ChefHat, QrCode, ShoppingBag, Star } from '@/components/icons'
import { draftTotal, fmtTime, linkFor, money, pickupOrder, saveUsual, tableOrder, unpaidAhead } from '@resto/core'
import { Banner, Button, Chip, Empty, Field, ListCard, Row, Segmented, SlideAction, Stepper, T, toast } from '@/components'
import { savedTable, useUser, userDevice } from '@/lib/session'
import { cart, useCart } from '@/lib/cart'
import { useMoney } from '@/lib/money'
import { UserScreen } from '@/views/user/head'

function slots(opens: string, closes: string) {
  const now = new Date()
  const [ch, cm] = closes.split(':').map(Number)
  const [oh, om] = opens.split(':').map(Number)
  const end = new Date(now)
  end.setHours(ch!, cm!, 0, 0)
  const start = new Date(now)
  start.setHours(oh!, om!, 0, 0)
  const t = new Date(Math.max(now.getTime() + 20 * 60_000, start.getTime()))
  t.setMinutes(Math.ceil(t.getMinutes() / 15) * 15, 0, 0)
  const out: string[] = []
  while (t < end && out.length < 16) {
    out.push(t.toISOString())
    t.setMinutes(t.getMinutes() + 15)
  }
  return out
}

export default function Cart() {
  const { s, user } = useUser()
  const { m } = useMoney()
  const lines = useCart()
  const tableId = savedTable()
  const joined = user && tableId ? linkFor(s, userDevice(user), tableId) : undefined
  const atTable = !!joined?.joined
  const [mode, setMode] = useState<'table' | 'pickup'>(atTable ? 'table' : 'pickup')
  const times = useMemo(() => slots(s.settings.opensAt, s.settings.closesAt), [s.settings.opensAt, s.settings.closesAt])
  const [at, setAt] = useState(times[0])
  const [tries, setTries] = useState(0)
  if (!user) return null
  const total = draftTotal(s, lines)
  const open = unpaidAhead(s, user)

  const place = async () => {
    const r = mode === 'table' ? tableOrder(userDevice(user), tableId!, lines) : pickupOrder(lines, at!)
    if (!r.ok) {
      setTries((n) => n + 1)
      return toast(r.msg, { tone: 'danger' })
    }
    await new Promise((ok) => setTimeout(ok, 700))
    cart.clear()
    toast(r.msg)
    router.dismissTo('/user/orders')
  }

  if (!lines.length)
    return (
      <UserScreen back title="Your order">
        <Empty art="plate" title="Your order is empty" body="Add dishes from the menu and they show up here." action={<Button variant="primary" label="Open the menu" onPress={() => router.dismissTo('/user/menu')} />} />
      </UserScreen>
    )

  return (
    <UserScreen
      back
      title="Your order"
      footer={<SlideAction key={`${mode}${tries}`} height={64} icon={mode === 'table' ? ChefHat : ShoppingBag} label={mode === 'table' ? `Slide to send · ${m(total)}` : `Slide to order · ${m(total)}`} doneLabel={mode === 'table' ? 'Sent to the kitchen' : 'Order placed'} disabled={mode === 'table' ? !atTable : !at} disabledLabel={mode === 'table' ? 'Scan your table first' : 'Pick a time first'} onCommit={place} />}
    >
      <ListCard>
        {lines.map((l, i) => {
          const item = s.menu.find((x) => x.id === l.itemId)
          if (!item) return null
          return (
            <Row
              key={`${l.itemId}${i}`}
              last={i === lines.length - 1}
              title={item.name}
              sub={[l.mods, l.note].filter(Boolean).join(' · ') || m((item.price + l.extra) * l.qty)}
              right={<Stepper label={item.name} value={l.qty} min={0} max={20} onChange={(q) => cart.setQty(i, q)} />}
            />
          )
        })}
      </ListCard>
      <Button variant="ghost" size="sm" label="Save as my usual" icon={(p) => <Star {...p} />} onPress={() => { saveUsual(lines); toast('Saved as your usual.') }} />

      <Field label="Where">
        <Segmented block label="Where" value={mode} onChange={setMode} items={[{ value: 'table', label: 'At my table' }, { value: 'pickup', label: 'Pickup' }]} />
      </Field>

      {mode === 'table' ? (
        atTable ? (
          <Banner tone="accent" body={`Sending to table ${joined!.table!.label}. Pay at the table when you are done.`} />
        ) : (
          <View style={{ gap: 12 }}>
            <Banner body="Scan the QR code on your table, then enter the code your waiter shows you." />
            <Button variant="primary" label="Scan your table" icon={(p) => <QrCode {...p} />} onPress={() => router.push('/user/scan')} />
          </View>
        )
      ) : (
        <View style={{ gap: 12 }}>
          {times.length ? (
            <Field label="Pickup time" help="Pay when you collect it.">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {times.map((t) => <Chip key={t} label={fmtTime(t)} selected={at === t} onPress={() => setAt(t)} />)}
              </View>
            </Field>
          ) : (
            <Banner body={`Puzzles is closed for pickup now. Orders open at ${s.settings.opensAt}.`} />
          )}
          {open > 0 ? <T v="caption" c="ink-muted">You have {m(open)} in unpaid pickup orders. The limit is {money(s, s.settings.orderAheadCap)}.</T> : null}
        </View>
      )}
    </UserScreen>
  )
}
