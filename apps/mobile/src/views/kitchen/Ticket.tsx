import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import Animated, { FadeOutUp, useReducedMotion } from 'react-native-reanimated'
import { CheckCheck, ChefHat, ChevronDown, ChevronUp, Flame } from '@/components/icons'
import { duration, radius, space } from '@resto/tokens'
import { bumpLine, bumpTicket, ackKitchenAlert, channelLabel, fireCourse, moveTicket, startTicket, type Station, type Ticket as TicketData } from '@resto/core'
import { Button, IconButton, Press, T } from '@/components'
import { useTheme } from '@/theme'
import { ageMmSs, onColor, useNow } from '@/lib/hooks'
import { CancelOverlay } from './CancelOverlay'

export function Ticket({ ticket, station, width, first, last }: { ticket: TicketData; station: Station; width: number; first: boolean; last: boolean }) {
  const { c } = useTheme()
  const reduced = useReducedMotion()
  const now = useNow(1000)
  const [struck, setStruck] = useState<string[]>([])
  const { tab, lines, alerts, held, since, started } = ticket
  const mins = (now - new Date(since).getTime()) / 60000
  const late = mins >= station.lateMin
  const tone = late ? c['age-late'] : mins >= station.warnMin ? c['age-warn'] : c['age-fresh']
  const label = tab.tableLabel ? `Table ${tab.tableLabel}` : `#${tab.no}`
  const course = Math.min(...lines.map((l) => l.course ?? 0).filter(Boolean), Infinity)
  const lowHeld = held > 0 ? nextHeldCourse(tab) : undefined
  const fg = onColor(tone)
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const meta = [`${tab.guests} ${tab.guests === 1 ? 'guest' : 'guests'}`, Number.isFinite(course) ? `Round ${course}` : '', held > 0 ? `${held} waiting` : ''].filter(Boolean).join(' · ')

  const bump = (id: string) => {
    const t = timers.current.get(id)
    if (t) {
      clearTimeout(t)
      timers.current.delete(id)
      setStruck((x) => x.filter((y) => y !== id))
      return
    }
    setStruck((x) => [...x, id])
    timers.current.set(id, setTimeout(() => {
      timers.current.delete(id)
      bumpLine(tab.id, id)
    }, 1500))
  }

  return (
    <Animated.View exiting={reduced ? undefined : FadeOutUp.duration(duration.quick)} style={{ width }}>
      <View style={{ borderRadius: radius.xs, overflow: 'hidden', backgroundColor: c.surface, borderWidth: late ? 2 : 1, borderColor: late ? c['age-late'] : c.line, minHeight: alerts.length ? 320 : undefined }}>
        <View style={{ backgroundColor: tone, paddingHorizontal: space[4], paddingVertical: space[3], flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
          <View style={{ flex: 1 }}>
            <T v="title" color={fg} numberOfLines={1}>{label}</T>
            <T v="bodySM" color={fg}>{channelLabel(tab.channel)}</T>
          </View>
          <T v="numeric" tabular color={fg}>{ageMmSs(since)}</T>
        </View>
        <View style={{ height: space[1], backgroundColor: c['surface-3'] }}>
          <View style={{ height: space[1], width: `${Math.min(100, (mins / station.lateMin) * 100)}%`, backgroundColor: tone }} />
        </View>
        <View style={{ padding: space[4], gap: space[3] }}>
          <T v="bodyS" c="ink-muted">{meta}</T>
          {alerts.map((l) => (
            <View key={l.id} style={{ backgroundColor: c['danger-soft'], borderLeftWidth: 3, borderLeftColor: c.danger, borderRadius: radius.xs, padding: space[3], gap: space[1] }}>
              <T v="label" color={c.danger}>Cancelled</T>
              <T v="kitchen" maxScale={1.3} strike>{l.qty} × {l.name}</T>
              <T v="bodyS" c="ink-muted">Voided by {l.alert?.by}{l.voidReason ? `. ${l.voidReason}` : ''}</T>
            </View>
          ))}
          {lines.map((l) => {
            const done = struck.includes(l.id)
            return (
              <Press key={l.id} onPress={() => bump(l.id)} accessibilityLabel={done ? `Undo, ${l.qty} × ${l.name}` : `Done, ${l.qty} × ${l.name}`} style={{ minHeight: 56, justifyContent: 'center', gap: space[1] }}>
                <T v="kitchen" maxScale={1.3} strike={done} c={done ? 'ink-faint' : 'ink'}>{l.qty} × {l.name}</T>
                {(l.mods || l.note) && (
                  <T v="body" maxScale={1.3} c="ink-muted" strike={done}>{[l.mods, l.note].filter(Boolean).join(' · ')}</T>
                )}
                {l.allergy ? <T v="bodySM" maxScale={1.3} c="danger" strike={done}>{l.allergy}</T> : null}
              </Press>
            )
          })}
          {lines.length > 0 &&
            (started ? (
              <Button label="Done" icon={(p) => <CheckCheck {...p} />} variant="primary" size="xl" block onPress={() => { bumpTicket(tab.id, station.id) }} accessibilityLabel={`Done, ${label}`} />
            ) : (
              <Button label="Start" icon={(p) => <Flame {...p} />} variant="primary" size="xl" block onPress={() => { startTicket(tab.id, station.id) }} accessibilityLabel={`Start, ${label}`} />
            ))}
          {lowHeld !== undefined && <Button label="Cook next" icon={(p) => <ChefHat {...p} />} variant="secondary" size="lg" block onPress={() => { fireCourse(tab.id) }} accessibilityLabel={`Cook next round, ${label}`} />}
          <View style={{ flexDirection: 'row', gap: space[2], justifyContent: 'flex-end' }}>
            <IconButton icon={(p) => <ChevronUp {...p} />} label={`Move ${label} up`} size={56} onPress={first ? undefined : () => moveTicket(station.id, tab.id, -1)} tone={first ? c['ink-faint'] : undefined} />
            <IconButton icon={(p) => <ChevronDown {...p} />} label={`Move ${label} down`} size={56} onPress={last ? undefined : () => moveTicket(station.id, tab.id, 1)} tone={last ? c['ink-faint'] : undefined} />
          </View>
        </View>
        {alerts.length > 0 && <CancelOverlay tab={tab} label={label} alerts={alerts} onAck={() => alerts.forEach((l) => ackKitchenAlert(tab.id, l.id))} />}
      </View>
    </Animated.View>
  )
}

function nextHeldCourse(tab: TicketData['tab']) {
  const n = tab.lines.filter((l) => l.state === 'held').map((l) => l.course ?? 0)
  return n.length ? Math.min(...n) : undefined
}
