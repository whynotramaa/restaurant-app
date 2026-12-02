import { useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { router, type Href } from 'expo-router'
import { ArrowRightLeft, Check, Clock, Plus, RefreshCw } from '@/components/icons'
import { REQUEST } from '@/components/admin'
import { useStore, tabTotals, openTable, closeEmptyTable, markClean, holdTable, releaseTable, newCode, ackRequest, requestBill, moveTab, since, mins } from '@resto/core'
import { Banner, Button, ConfirmSheet, Empty, Field, Input, Row, Sheet, Stepper, T, TableStatus, toast } from '@/components'
import { useTheme } from '@/theme'
import { useMoney } from '@/lib/money'
import { useTick, useChanged } from '@/lib/hooks'
import { radius } from '@resto/tokens'

const LIVE = ['seated', 'ordered', 'served', 'bill_requested']
const REQ_WORD = { water: 'water', waiter: 'a waiter', bill: 'the bill' }
export const REQ_LABEL = { water: 'Water', waiter: 'Waiter', bill: 'Bill' }

function Kv({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <T v="bodyS" c="ink-muted">{label}</T>
      <T v={strong ? 'bodySM' : 'bodyS'} tabular>{value}</T>
    </View>
  )
}

export function TableSheet({ id, onClose, onMoved }: { id: string | null; onClose: () => void; onMoved: (id: string) => void }) {
  useTick()
  const s = useStore()
  const { c } = useTheme()
  const { m } = useMoney()
  const found = s.tables.find((x) => x.id === id)
  const [keep, setKeep] = useState(found)
  if (found && found !== keep) setKeep(found)
  const t = found ?? keep
  const [mode, setMode] = useState<'main' | 'move' | 'hold'>('main')
  const [guests, setGuests] = useState(2)
  const [note, setNote] = useState('')
  const [code, setCode] = useState(false)
  const fresh = useChanged(id)
  if (fresh) {
    setMode('main')
    setNote('')
    setCode(false)
    const x = s.tables.find((z) => z.id === id)
    if (x) setGuests(Math.min(2, x.seats))
  }

  if (!t) return null
  const tab = s.tabs.find((x) => x.id === t.tabId)
  const totals = tab ? tabTotals(s, tab) : undefined
  const live = LIVE.includes(t.state)
  const area = s.areas.find((a) => a.id === t.areaId)
  const free = s.tables.filter((x) => x.state === 'free' && x.seats >= (t.guests ?? 1))
  const hasLines = !!tab && tab.lines.length > 0
  const go = (href: string) => {
    onClose()
    router.push(href as Href)
  }
  const ReqIcon = REQUEST[t.request?.kind ?? 'bill'].icon

  let footer: ReactNode = null
  if (mode === 'hold') footer = <Button block variant="primary" label="Hold table" onPress={() => { holdTable(t.id, note.trim() || 'Held'); toast(`Table ${t.label} held.`); setMode('main') }} />
  else if (mode === 'main') {
    if (t.state === 'free') footer = <Button block variant="primary" label={`Open table for ${guests}`} onPress={() => { openTable(t.id, guests); toast(`Table ${t.label} opened for ${guests}.`) }} />
    else if (t.state === 'reserved') footer = <Button block variant="primary" label="Release table" onPress={() => { releaseTable(t.id); toast(`Table ${t.label} released.`); onClose() }} />
    else if (t.state === 'cleaning') footer = <Button block variant="primary" icon={(p) => <Check {...p} />} label="Mark table reset" onPress={() => { markClean(t.id); toast(`Table ${t.label} is free.`) }} />
    else if (live && t.state === 'bill_requested' && tab) footer = <Button block variant="primary" label="Open bill" onPress={() => go(`/admin/bill/${tab.id}`)} />
    else if (live) footer = <Button block variant="primary" icon={(p) => <Plus {...p} />} label="Add order" onPress={() => go(`/admin/order-new?table=${t.id}`)} />
  }

  return (
    <>
      <Sheet
        open={!!id}
        onClose={onClose}
        title={mode === 'move' ? `Move Table ${t.label}` : mode === 'hold' ? `Hold Table ${t.label}` : `Table ${t.label}`}
        sub={mode === 'move' ? 'The order, bill and session code move with the party. The old table goes to cleaning.' : `${area?.name} · ${t.seats} seats`}
        footer={footer}
      >
        {mode === 'move' ? (
          <View style={{ gap: 12 }}>
            {free.length === 0 ? (
              <Empty title="No free table fits this party." body="Free up a table or reset one that is being cleaned." />
            ) : (
              <View>
                {free.map((x, i) => (
                  <Row
                    key={x.id}
                    last={i === free.length - 1}
                    title={`Table ${x.label}`}
                    sub={`${x.seats} seats · ${s.areas.find((a) => a.id === x.areaId)?.name}`}
                    onPress={() => {
                      if (!tab) return
                      moveTab(tab.id, x.id)
                      setMode('main')
                      onMoved(x.id)
                      toast(`Table ${t.label} moved to ${x.label}.`)
                    }}
                  />
                ))}
              </View>
            )}
            <Button block variant="ghost" label="Back to table" onPress={() => setMode('main')} />
          </View>
        ) : mode === 'hold' ? (
          <View style={{ gap: 12 }}>
            <Field label="Booking note">
              <Input value={note} onChangeText={setNote} placeholder="Name and time, e.g. Joshi · 20:00" autoFocus accessibilityLabel="Booking note" />
            </Field>
            <Button block variant="ghost" label="Back to table" onPress={() => setMode('main')} />
          </View>
        ) : (
          <View style={{ gap: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <T v="displayM" numberOfLines={1} style={{ flex: 1 }}>{t.label}</T>
              <TableStatus state={t.state} live={live} />
            </View>

            {t.request && (
              <Banner
                body={`Asks for ${REQ_WORD[t.request.kind]} · ${since(t.request.at)}${t.request.acked ? ' · on it' : ''}`}
                action={
                  !t.request.acked ? (
                    <Button label="Acknowledge" size="sm" icon={(p) => <ReqIcon {...p} />} onPress={() => ackRequest(t.id)} />
                  ) : (
                    <Button label="Close request" size="sm" icon={(p) => <Check {...p} />} onPress={() => { ackRequest(t.id, true); toast(`Request at Table ${t.label} closed.`) }} />
                  )
                }
              />
            )}

            {t.state === 'free' && (
              <View style={{ gap: 12 }}>
                <Field label="Guests" help={guests > t.seats ? 'More guests than seats. Add chairs under Tables and areas.' : undefined}>
                  <Stepper label="Guests" value={guests} onChange={setGuests} min={1} max={20} />
                </Field>
                <Button block variant="ghost" icon={(p) => <Clock {...p} />} label="Hold for a booking" onPress={() => setMode('hold')} />
              </View>
            )}

            {t.state === 'reserved' && (
              <View style={{ gap: 12 }}>
                <T v="bodyS" c="ink-muted">{`Held for ${t.reservedFor}.`}</T>
                <Button block variant="secondary" label="Seat the booking" onPress={() => { openTable(t.id, Math.min(t.seats, 4)); toast(`Table ${t.label} seated.`) }} />
              </View>
            )}

            {t.state === 'cleaning' && <T v="bodyS" c="ink-muted">Paid and being reset. Mark it free once the table is clean and laid.</T>}

            {live && (
              <View style={{ gap: 16 }}>
                <View style={{ gap: 8 }}>
                  <T v="label" c="ink-muted">Session code</T>
                  <View accessible accessibilityLabel={`Session code ${t.code?.split('').join(' ')}`} style={{ flexDirection: 'row', gap: 8 }}>
                    {t.code?.split('').map((d, i) => (
                      <View key={i} style={{ flex: 1, height: 56, borderRadius: radius.sm, backgroundColor: c['surface-2'], borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
                        <T v="tableNum" tabular>{d}</T>
                      </View>
                    ))}
                  </View>
                  <T v="caption" c="ink-muted">Guests type this after scanning the table QR. It stops working when the bill is paid.</T>
                </View>
                <View style={{ gap: 8 }}>
                  <Kv label="Guests" value={String(t.guests)} />
                  <Kv label="Seated" value={t.seatedAt ? mins(t.seatedAt) : 'Not seated'} />
                  <Kv label="Server" value={t.server ?? 'No server'} />
                  <Kv label="Items" value={String(totals?.items ?? 0)} />
                  <Kv label="Running total" value={totals ? m(totals.total) : 'Nothing ordered'} strong />
                </View>
                <View style={{ gap: 8 }}>
                  {t.state === 'bill_requested' && <Button block variant="secondary" icon={(p) => <Plus {...p} />} label="Add order" onPress={() => go(`/admin/order-new?table=${t.id}`)} />}
                  {t.state !== 'bill_requested' && hasLines && tab && <Button block variant="secondary" label="Open bill" onPress={() => go(`/admin/bill/${tab.id}`)} />}
                  {t.state !== 'bill_requested' && hasLines && tab && <Button block variant="secondary" label="Request bill" onPress={() => { requestBill(tab.id); toast(`Bill requested for Table ${t.label}.`) }} />}
                  <Button block variant="ghost" icon={(p) => <ArrowRightLeft {...p} />} label="Move table" onPress={() => setMode('move')} />
                  <Button block variant="ghost" icon={(p) => <RefreshCw {...p} />} label="Make new code" onPress={() => setCode(true)} />
                  {tab && tab.lines.length === 0 && <Button block variant="ghost" label="Close table" onPress={() => { closeEmptyTable(t.id); toast(`Table ${t.label} closed.`); onClose() }} />}
                </View>
              </View>
            )}
          </View>
        )}
      </Sheet>
      <ConfirmSheet
        open={code}
        onClose={() => setCode(false)}
        title={`Make a new code for Table ${t.label}?`}
        body="The old code stops working at once. Guests need the new one for their next order."
        confirm="Make new code"
        onConfirm={() => {
          newCode(t.id)
          toast('New code made. The old one stopped working.')
        }}
      />
    </>
  )
}
