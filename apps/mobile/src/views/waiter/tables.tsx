import { touch } from '@resto/tokens'
import { useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { closeEmptyTable, markClean, mins, openTable, stateToken, stateWord, tableAllergy, useStore, type DiningTable, type State } from '@resto/core'
import { Button, ConfirmSheet, Grid, ListCard, Row, Segmented, Sheet, Stepper, T, TableStatus, TableTile, useTone } from '@/components'
import { toast } from '@/components/overlay'
import { useLayout, useTick } from '@/lib/hooks'
import { WaiterScreen } from './head'

const LIVE = ['seated', 'ordered', 'served', 'bill_requested']

function nextFact(s: State, t: DiningTable) {
  if (t.request && !t.request.acked) return `Asks for ${t.request.kind === 'waiter' ? 'a waiter' : t.request.kind === 'bill' ? 'the bill' : 'water'}`
  if (t.state === 'reserved') return t.reservedFor ?? 'Held'
  const tab = s.tabs.find((x) => x.id === t.tabId)
  const allergy = tableAllergy(s, t.id)
  if (allergy) return allergy
  const held = new Set(tab?.lines.filter((l) => l.state === 'held').map((l) => l.course ?? 0))
  if (held.size) return `${held.size} on hold`
  if (t.state === 'free') return `${t.seats} seats`
  return ''
}

export function Tables() {
  const s = useStore()
  const { tablet } = useLayout()
  const tone = useTone()
  const [area, setArea] = useState('all')
  const [pick, setPick] = useState<string>()
  useTick()
  const list = s.tables.filter((t) => area === 'all' || t.areaId === area)
  const picked = s.tables.find((t) => t.id === pick)
  const detail = (t: DiningTable) => [t.guests ? `${t.guests} guests` : '', t.seatedAt && LIVE.includes(t.state) ? mins(t.seatedAt) : '', nextFact(s, t)].filter(Boolean)
  return (
    <WaiterScreen title="Tables">
      <Segmented label="Area" height={touch.staff} value={area} onChange={setArea} items={[{ value: 'all', label: 'All' }, ...s.areas.map((a) => ({ value: a.id, label: a.name }))]} />
      {tablet ? (
        <Grid min={170}>
          {list.map((t) => (
            <TableTile key={t.id} table={t} onPress={() => setPick(t.id)} timer={detail(t).join(' · ') || undefined} />
          ))}
        </Grid>
      ) : (
        <ListCard>
          {list.map((t, i) => (
            <Row
              key={t.id}
              last={i === list.length - 1}
              minHeight={72}
              onPress={() => setPick(t.id)}
              accessibilityLabel={`Table ${t.label}, ${stateWord[t.state]}`}
              left={<T v="tableNum" color={tone(stateToken[t.state] ?? 'ink')} style={{ minWidth: 56 }}>{t.label}</T>}
              title={<TableStatus state={t.state} />}
              sub={detail(t).join(' · ') || undefined}
            />
          ))}
        </ListCard>
      )}
      <TableSheet table={picked} onClose={() => setPick(undefined)} />
    </WaiterScreen>
  )
}

function TableSheet({ table: t, onClose }: { table?: DiningTable; onClose: () => void }) {
  const s = useStore()
  const [guests, setGuests] = useState(2)
  const [opened, setOpened] = useState<string>()
  const [confirm, setConfirm] = useState(false)
  const [last, setLast] = useState(t)
  if (t && t !== last) setLast(t)
  const shown = t ?? last
  if (!shown) return null
  const tab = s.tabs.find((x) => x.id === shown.tabId)
  const live = LIVE.includes(shown.state)
  const justOpened = opened === shown.id && live
  const close = () => {
    setOpened(undefined)
    setConfirm(false)
    onClose()
  }
  const name = `Table ${shown.label}`

  let footer: ReactNode
  let body: ReactNode
  if (shown.state === 'free') {
    body = (
      <View style={{ gap: 12 }}>
        <T v="bodyS" c="ink-muted">{shown.seats} seats</T>
        <Stepper size="lg" label="Guests" value={guests} min={1} max={Math.max(shown.seats, 12)} onChange={setGuests} />
      </View>
    )
    footer = <Button size="lg" variant="primary" block label="Open table" onPress={() => { openTable(shown.id, guests); setOpened(shown.id); toast(`${name} opened.`) }} />
  } else if (live) {
    body = (
      <View style={{ gap: 16 }}>
        <View style={{ gap: 4, alignItems: 'center' }}>
          <T v="displayL" tabular>{shown.code}</T>
          <T v="bodyS" c="ink-muted" align="center">{justOpened ? 'Give this code to the guests.' : 'Guests type this after scanning the table QR.'}</T>
        </View>
        <View style={{ flexDirection: 'row', gap: 24, justifyContent: 'center' }}>
          <T v="bodyS" c="ink-muted" tabular>{shown.guests} guests</T>
          {shown.seatedAt ? <T v="bodyS" c="ink-muted" tabular>Seated {mins(shown.seatedAt)}</T> : null}
        </View>
      </View>
    )
    footer = justOpened ? (
      <Button size="lg" variant="primary" block label="Done" onPress={close} />
    ) : shown.state === 'seated' && tab && tab.lines.length === 0 ? (
      <Button size="lg" variant="secondary" block label="Close table" onPress={() => setConfirm(true)} />
    ) : undefined
  } else if (shown.state === 'cleaning') {
    body = <T v="bodyS" c="ink-muted">Guests have left. Reset the table when it is wiped and laid.</T>
    footer = <Button size="lg" variant="primary" block label="Mark table reset" onPress={() => { markClean(shown.id); toast(`${name} reset.`); close() }} />
  } else if (shown.state === 'reserved') {
    body = <T v="body">{shown.reservedFor ? `Held for ${shown.reservedFor}.` : 'Held for a booking.'}</T>
  } else {
    body = <T v="bodyS" c="ink-muted">{name} is {stateWord[shown.state].toLowerCase()}.</T>
  }

  return (
    <>
      <Sheet open={!!t && !confirm} onClose={close} title={name} sub={stateWord[shown.state]} footer={footer}>
        {body}
      </Sheet>
      <ConfirmSheet
        open={confirm}
        onClose={() => setConfirm(false)}
        title={`Close ${name}?`}
        body="Nothing was ordered here. The session code stops working and the table goes back to free."
        confirm="Close table"
        danger
        onConfirm={() => { closeEmptyTable(shown.id); toast(`${name} closed.`); close() }}
      />
    </>
  )
}
