import { useState, type ReactNode } from 'react'
import { Image, View, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { mix } from '@/lib/hooks'
import { Perforation } from '@/components'

const grain = require('../../../assets/images/grain.png')

export function Ticket({ tone = 'pop-butter', children, stub, dim, style }: { tone?: string; children: ReactNode; stub?: ReactNode; dim?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c, name } = useTheme()
  const dark = name === 'evening'
  const col = ((c as Record<string, unknown>)[tone] as string) ?? c['pop-butter']
  const bg = mix(col, c.surface, dark ? 0.16 : 0.26)
  const stubBg = mix(col, c.surface, dark ? 0.26 : 0.4)
  const [box, setBox] = useState({ w: 0, h: 0 })
  return (
    <View onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={[{ borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: bg, overflow: 'hidden', opacity: dim ? 0.5 : 1 }, style]}>
      {box.w ? (
        <Svg width={box.w} height={box.h} style={{ position: 'absolute' }} pointerEvents="none">
          <Circle cx={box.w * 0.96} cy={0} r={Math.min(box.w, box.h) * 0.42} fill={col} fillOpacity={dark ? 0.32 : 0.45} />
          <Circle cx={box.w * 0.96} cy={0} r={Math.min(box.w, box.h) * 0.42 + 18} fill="none" stroke={col} strokeOpacity={0.35} strokeWidth={2} />
        </Svg>
      ) : null}
      <Image source={grain} resizeMode="repeat" pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%', opacity: dark ? 0.5 : 0.35, mixBlendMode: 'overlay' }} />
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
