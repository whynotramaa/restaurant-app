import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Droplets, ListChecks } from '@/components/icons'
import { space, touch } from '@resto/tokens'
import { ticketsFor } from '@resto/core'
import { Button, Empty, Sheet, T } from '@/components'
import { AccountButton } from '@/components/account'
import { useTheme } from '@/theme'
import { useMe } from '@/lib/session'
import { useLayout } from '@/lib/hooks'
import { prefs } from '@/lib/storage'
import { StationPicker } from '@/views/kitchen/StationPicker'
import { Ticket } from '@/views/kitchen/Ticket'
import { AllDay } from '@/views/kitchen/AllDay'
import { WasteSheet } from '@/views/kitchen/WasteSheet'

const RAIL = 300

export default function Kitchen() {
  const { c } = useTheme()
  const { s } = useMe()
  const insets = useSafeAreaInsets()
  const { width, tablet, landscape, gutter } = useLayout()
  const saved = prefs.get('station')
  const [pick, setPick] = useState(s.stations.some((x) => x.id === saved) ? saved! : s.stations[0]!.id)
  const [rail, setRail] = useState(false)
  const [waste, setWaste] = useState(false)
  const station = s.stations.find((x) => x.id === pick) ?? s.stations[0]!
  const tickets = ticketsFor(s, station.id)
  const cols = tablet ? (landscape ? 3 : 2) : 1
  const gap = space[4]
  const avail = width - gutter * 2 - (tablet ? RAIL + gap : 0)
  const w = Math.floor((avail - gap * (cols - 1)) / cols)

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top + space[3] }}>
      <View style={{ paddingHorizontal: gutter, gap: space[3], paddingBottom: space[3] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <StationPicker stations={s.stations} value={station.id} onChange={(id) => { setPick(id); prefs.set('station', id) }} />
          </View>
          <AccountButton size={touch.staff} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <T v="numeric" tabular numberOfLines={1} style={{ flex: 1 }}>{tickets.length} {tickets.length === 1 ? 'ticket' : 'tickets'}</T>
          {!tablet && <Button label="Totals" icon={(p) => <ListChecks {...p} />} onPress={() => setRail(true)} />}
          <Button label="Thrown away" icon={(p) => <Droplets {...p} />} onPress={() => setWaste(true)} />
        </View>
      </View>
      <View style={{ flex: 1, flexDirection: 'row', gap }}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: insets.bottom + space[6], flexDirection: 'row', flexWrap: 'wrap', gap, alignItems: 'flex-start' }}>
          {tickets.length === 0 ? (
            <View style={{ width: '100%' }}>
              <Empty art="ticket" title={`No tickets for ${station.name}.`} body="New orders for this station appear here the moment they are sent." />
            </View>
          ) : (
            tickets.map((t, i) => <Ticket key={t.tab.id} ticket={t} station={station} width={w} first={i === 0} last={i === tickets.length - 1} />)
          )}
        </ScrollView>
        {tablet && (
          <ScrollView style={{ width: RAIL + gutter, flexGrow: 0 }} contentContainerStyle={{ paddingRight: gutter, paddingBottom: insets.bottom + space[6], gap: space[3] }}>
            <T v="label" c="ink-muted">Totals</T>
            <AllDay s={s} stationId={station.id} />
          </ScrollView>
        )}
      </View>
      {!tablet && (
        <Sheet open={rail} onClose={() => setRail(false)} title="Totals" sub={station.name}>
          <AllDay s={s} stationId={station.id} />
        </Sheet>
      )}
      <WasteSheet open={waste} onClose={() => setWaste(false)} stock={s.stock} />
    </View>
  )
}
