import { View } from 'react-native'
import { radius, space } from '@resto/tokens'
import type { Line, Tab } from '@resto/core'
import { Button, T } from '@/components'
import { useTheme } from '@/theme'
import { alpha, onColor } from '@/lib/hooks'

function Stripes() {
  const { c } = useTheme()
  return (
    <View style={{ height: space[4], overflow: 'hidden', flexDirection: 'row', backgroundColor: c['danger-soft'] }}>
      {Array.from({ length: 40 }, (_, i) => (
        <View key={i} style={{ width: space[3], marginRight: space[3], backgroundColor: c.danger, transform: [{ skewX: '-30deg' }] }} />
      ))}
    </View>
  )
}

export function CancelOverlay({ tab, label, alerts, onAck }: { tab: Tab; label: string; alerts: Line[]; onAck: () => void }) {
  const { c } = useTheme()
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: radius.xs, overflow: 'hidden', backgroundColor: alpha(c.surface, 0.97), justifyContent: 'space-between' }}>
      <Stripes />
      <View style={{ padding: space[4], gap: space[3], alignItems: 'flex-start' }}>
        <View style={{ backgroundColor: c.danger, borderRadius: radius.xs, paddingHorizontal: space[3], paddingVertical: space[1] }}>
          <T v="title" color={onColor(c.danger)}>Cancelled</T>
        </View>
        {alerts.map((l) => (
          <View key={l.id} style={{ gap: space[1] }}>
            <T v="kitchen" maxScale={1.3}>{l.qty} × {l.name}</T>
            <T v="bodyS" c="ink-muted">{label}. Cancelled by {l.alert?.by}{l.voidReason ? `. ${l.voidReason}` : ''}</T>
          </View>
        ))}
      </View>
      <View style={{ paddingHorizontal: space[4], paddingBottom: space[4] }}>
        <Button label="Got it" variant="danger" size="lg" block onPress={onAck} accessibilityLabel={`Got it, cancelled on ${label}`} />
      </View>
      <Stripes />
    </View>
  )
}
