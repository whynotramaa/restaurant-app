import { View } from 'react-native'
import Animated, { FadeOut, LinearTransition, useReducedMotion } from 'react-native-reanimated'
import { HandPlatter } from '@/components/icons'
import { channelLabel, deliverLine, readyToDeliver, since as ago, stateToken, stateWord, useStore, type Line, type Tab } from '@resto/core'
import { duration } from '@resto/tokens'
import { Button, Card, Empty, T, useTone } from '@/components'
import { toast } from '@/components/overlay'
import { useTick } from '@/lib/hooks'
import { useTheme } from '@/theme'
import { WaiterScreen } from './head'

type Ready = ReturnType<typeof readyToDeliver>[number]

export function Deliver() {
  const s = useStore()
  const reduced = useReducedMotion()
  const { c } = useTheme()
  const tone = useTone()
  useTick()
  const groups = new Map<string, { tab: Tab; rows: Ready[] }>()
  for (const r of readyToDeliver(s)) {
    const g = groups.get(r.tab.id)
    if (g) g.rows.push(r)
    else groups.set(r.tab.id, { tab: r.tab, rows: [r] })
  }
  const exiting = reduced ? undefined : FadeOut.duration(duration.quick)
  const layout = reduced ? undefined : LinearTransition.duration(duration.quick)

  const whereOf = (tab: Tab) => {
    const t = tab.tableId ? s.tables.find((x) => x.id === tab.tableId) : undefined
    return t ? { head: t.label, short: `Table ${t.label}`, state: t.state } : { head: `#${tab.no}`, short: `order #${tab.no}${tab.name ? ` for ${tab.name}` : ''}`, state: undefined }
  }

  const deliverOne = (tab: Tab, line: Line) => {
    deliverLine(tab.id, line.id)
    toast(`${line.name} delivered to ${whereOf(tab).short}.`)
  }

  const deliverAll = (tab: Tab, rows: Ready[]) => {
    rows.forEach((r) => deliverLine(tab.id, r.line.id))
    toast(`${rows.length} ${rows.length === 1 ? 'dish' : 'dishes'} delivered to ${whereOf(tab).short}.`)
  }

  return (
    <WaiterScreen title="Deliver">
      {groups.size === 0 ? (
        <Empty art="plate" title="Nothing to deliver." body="Dishes the kitchen marks ready show up here, oldest first." />
      ) : (
        <View style={{ gap: 16 }}>
          {[...groups.values()].map(({ tab, rows }) => {
            const w = whereOf(tab)
            return (
              <Animated.View key={tab.id} layout={layout} exiting={exiting}>
                <Card>
                  <View style={{ gap: 16 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <T v="tableNum" color={w.state ? tone(stateToken[w.state] ?? 'ink') : c.ink} numberOfLines={1}>{w.head}</T>
                      <View style={{ flex: 1 }}>
                        <T v="cardTitle" numberOfLines={1}>{w.state ? stateWord[w.state] : tab.name ?? channelLabel(tab.channel)}</T>
                        {!w.state && tab.name ? <T v="bodyS" c="ink-muted">{channelLabel(tab.channel)}</T> : null}
                      </View>
                    </View>
                    <View style={{ gap: 12 }}>
                      {rows.map(({ line, since }) => (
                        <Animated.View key={line.id} layout={layout} exiting={exiting} style={{ gap: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.line }}>
                          <View style={{ gap: 2 }}>
                            <T v="numeric">{line.qty} × {line.name}</T>
                            {line.mods ? <T v="bodyS" c="ink-muted">{line.mods}</T> : null}
                            <T v="bodyS" c="ink-muted" tabular>Ready {ago(since)}</T>
                          </View>
                          <Button size="lg" variant="primary" block label="Mark delivered" icon={(p) => <HandPlatter {...p} />} accessibilityLabel={`Mark ${line.name} delivered to ${w.short}`} onPress={() => deliverOne(tab, line)} />
                        </Animated.View>
                      ))}
                    </View>
                    {rows.length > 1 ? <Button size="lg" variant="secondary" block label={`Deliver all for ${w.short.charAt(0).toUpperCase() + w.short.slice(1)}`} onPress={() => deliverAll(tab, rows)} /> : null}
                  </View>
                </Card>
              </Animated.View>
            )
          })}
        </View>
      )}
    </WaiterScreen>
  )
}
