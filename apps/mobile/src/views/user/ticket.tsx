import type { ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { mix } from '@/lib/hooks'
import { Perforation } from '@/components'

export function Ticket({ tone = 'pop-butter', children, stub, dim, style }: { tone?: string; children: ReactNode; stub?: ReactNode; dim?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c, name } = useTheme()
  const dark = name === 'evening'
  const col = ((c as Record<string, unknown>)[tone] as string) ?? c['pop-butter']
  const bg = mix(col, c.surface, dark ? 0.16 : 0.26)
  const stubBg = mix(col, c.surface, dark ? 0.26 : 0.4)
  return (
    <View style={[{ borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: bg, overflow: 'hidden', opacity: dim ? 0.5 : 1 }, style]}>
      <View style={{ padding: 20, gap: 8 }}>{children}</View>
      {stub ? (
        <>
          <Perforation hole={c.canvas} line={mix(col, c.ink, 0.45)} />
          <View style={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: 16, backgroundColor: stubBg + '00' }}>{stub}</View>
        </>
      ) : null}
    </View>
  )
}
