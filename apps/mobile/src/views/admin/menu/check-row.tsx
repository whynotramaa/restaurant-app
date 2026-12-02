import { View } from 'react-native'
import { Check } from '@/components/icons'
import { radius, touch } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Press, T } from '@/components'

export function CheckRow({ label, sub, on, onPress }: { label: string; sub?: string; on: boolean; onPress: () => void }) {
  const { c } = useTheme()
  return (
    <Press onPress={onPress} scale={0.99} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label} style={{ minHeight: touch.admin, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 24, height: 24, borderRadius: radius.xs, borderWidth: 1.5, borderColor: on ? c.ink : c['line-strong'], backgroundColor: on ? c.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {on ? <Check size={16} color={c.canvas} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <T v="body">{label}</T>
        {sub ? <T v="caption" c="ink-muted">{sub}</T> : null}
      </View>
    </Press>
  )
}
