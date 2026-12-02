import { View } from 'react-native'
import { Smartphone, User } from '@/components/icons'
import type { Line } from '@resto/core'
import { T } from '@/components'
import { useTheme } from '@/theme'
import { alpha } from '@/lib/hooks'

export const STATUS: Record<string, [string, string]> = {
  open: ['Open', 'pop-sky'],
  requested: ['Wants bill', 'status-bill'],
  partially_paid: ['Part paid', 'pop-butter'],
  paid: ['Paid', 'success'],
  voided: ['Voided', 'danger'],
}

export function Origin({ l }: { l: Line }) {
  const { c } = useTheme()
  const guest = l.origin.kind === 'guest'
  const Icon = guest ? Smartphone : User
  return (
    <View accessible accessibilityLabel={guest ? 'Added from a guest phone' : 'Added by staff'} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 22, paddingHorizontal: 8, borderRadius: 11, backgroundColor: guest ? alpha(c['pop-sky'], 0.2) : c['surface-2'] }}>
      <Icon size={12} color={c['ink-muted']} />
      <T v="caption" c="ink-muted">{l.origin.kind === 'guest' ? `Phone ${l.origin.device}` : l.origin.name}</T>
    </View>
  )
}
