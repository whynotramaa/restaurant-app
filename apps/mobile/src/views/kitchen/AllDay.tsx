import { View } from 'react-native'
import { radius, space } from '@resto/tokens'
import { allDayCounts, toggleAvailable, type State } from '@resto/core'
import { Switch, T, toast } from '@/components'
import { useTheme } from '@/theme'

export function AllDay({ s, stationId }: { s: State; stationId: string }) {
  const { c } = useTheme()
  const rows = allDayCounts(s, stationId)
  return (
    <View style={{ gap: space[1] }}>
      {rows.map(({ item, qty }) => (
        <View key={item.id} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[3], borderRadius: radius.xs, backgroundColor: c['surface-2'] }}>
          <View style={{ flex: 1 }}>
            <T v="body" strike={!item.available} c={item.available ? 'ink' : 'ink-muted'} numberOfLines={2} maxScale={1.3}>{item.name}</T>
            {!item.available && <T v="caption" c="danger">Sold out</T>}
          </View>
          <T v="kitchenCount" tabular>{qty}</T>
          <Switch
            label={`${item.name} available`}
            value={item.available}
            onChange={() => {
              toggleAvailable(item.id)
              toast(item.available ? `${item.name} marked unavailable.` : `${item.name} available again.`)
            }}
          />
        </View>
      ))}
    </View>
  )
}
