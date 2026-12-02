import { memo, useState } from 'react'
import { View } from 'react-native'
import { router, type Href } from 'expo-router'
import { Ban, Check, Flame } from '@/components/icons'
import { advanceLine, channelLabel, fireCourse, isOwner, mins, serveAllReady, tabTotals, useStore, voidLine } from '@resto/core'
import type { Line, Tab } from '@resto/core'
import { Button, Card, ConfirmSheet, IconButton, Press, Status, T, toast } from '@/components'
import { useTheme } from '@/theme'
import { useMoney } from '@/lib/money'
import { useNow } from '@/lib/hooks'
import { LINE, REASONS_VOID } from './shared'

function Progress({ t }: { t: Tab }) {
  const { c } = useTheme()
  const live = t.lines.filter((l) => l.state !== 'voided')
  if (!live.length) return null
  const order = ['served', 'ready', 'preparing', 'sent', 'held'] as const
  const total = live.reduce((a, l) => a + l.qty, 0)
  return (
    <View accessible accessibilityLabel={`Kitchen progress, ${live.filter((l) => l.state === 'served').length} of ${live.length} dishes served`} style={{ flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden', gap: 2, backgroundColor: c['surface-3'] }}>
      {order.map((st) => {
        const n = live.filter((l) => l.state === st).reduce((a, l) => a + l.qty, 0)
        return n ? <View key={st} style={{ flex: n / total, backgroundColor: c[LINE[st].token as 'accent'] as string }} /> : null
      })}
    </View>
  )
}

export const OrderCard = memo(function OrderCard({ t }: { t: Tab }) {
  const owner = useStore(isOwner)
  const settings = useStore((x) => x.settings)
  const now = useNow()
  const { c } = useTheme()
  const { m } = useMoney()
  const [voiding, setVoiding] = useState<Line | null>(null)
  const held = t.lines.some((l) => l.state === 'held')
  const nextCourse = held ? Math.min(...t.lines.filter((l) => l.state === 'held').map((l) => l.course ?? 2)) : 0
  const ready = t.lines.some((l) => l.state === 'ready')
  const age = (now - new Date(t.openedAt).getTime()) / 60_000
  const cooking = !!voiding && ['preparing', 'ready', 'served'].includes(voiding.state)
  const needsOk = cooking && !owner
  const title = t.tableLabel ? `Table ${t.tableLabel}` : t.name || `Order #${t.no}`
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="cardTitle" numberOfLines={1}>{title}</T>
          <T v="caption" c="ink-muted">#{t.no} · {channelLabel(t.channel)}{t.tableLabel && t.name ? ` · ${t.name}` : ''}</T>
        </View>
        <T v="numeric" tabular c={age > 30 ? 'danger' : 'ink-muted'}>{mins(t.openedAt)}</T>
      </View>
      <Progress t={t} />
      <View style={{ gap: 8 }}>
        {t.lines.filter((l) => l.state !== 'voided').map((l) => {
          const def = LINE[l.state]
          const status = <Status token={def.token} size="sm">{def.word}</Status>
          return (
            <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}>
              <T v="bodySM" style={{ flex: 1 }}>
                <T v="bodySM" tabular>{l.qty} ×</T> {l.name}
                {l.mods ? <T v="bodySM" c="ink-faint">{` · ${l.mods}`}</T> : null}
                {l.course && l.course > 1 ? <T v="bodySM" c="ink-faint">{` · course ${l.course}`}</T> : null}
              </T>
              {def.next && l.state !== 'held' ? (
                <Press onPress={() => advanceLine(t.id, l.id)} accessibilityLabel={`${l.name}: ${def.word}. Mark ${def.next.toLowerCase()}`} hitSlop={8}>
                  {status}
                </Press>
              ) : (
                status
              )}
              <IconButton label={`Remove ${l.name}`} size={44} tone={c['ink-muted']} icon={(p) => <Ban {...p} />} onPress={() => setVoiding(l)} />
            </View>
          )
        })}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <T v="numeric" tabular style={{ flex: 1, minWidth: 80 }}>{m(tabTotals({ settings }, t).total)}</T>
        {held ? <Button size="sm" label="Cook next" icon={(p) => <Flame {...p} />} onPress={() => { fireCourse(t.id); toast(`Round ${nextCourse} sent to the kitchen.`) }} /> : null}
        {ready ? <Button size="sm" label="Mark served" icon={(p) => <Check {...p} />} onPress={() => { serveAllReady(t.id); toast('Ready dishes marked served.') }} accessibilityLabel={`Serve all ready dishes for ${title}`} /> : null}
        <Button size="sm" variant="ghost" label="Open bill" onPress={() => router.push(`/admin/bill/${t.id}` as Href)} accessibilityLabel={`Open bill for ${title}`} />
      </View>
      <ConfirmSheet
        open={!!voiding}
        onClose={() => setVoiding(null)}
        title={voiding ? `Remove ${voiding.qty} × ${voiding.name}?` : ''}
        body={needsOk ? 'Cooking has started, so the owner has to OK this. The item stays on the bill until then.' : 'The item comes off the bill. The kitchen sees the cancellation.'}
        confirm={needsOk ? 'Ask the owner' : 'Remove item'}
        keepLabel="Keep item"
        note="Logged with your name and reason."
        danger
        reasonLabel="Reason"
        reasons={REASONS_VOID}
        onConfirm={(reason) => {
          if (!voiding) return
          const r = voidLine(t.id, voiding.id, reason)
          toast(r.msg, { tone: r.ok || r.requested ? 'success' : 'danger' })
        }}
      />
    </Card>
  )
})
