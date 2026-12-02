import { Text, type TextProps, type TextStyle } from 'react-native'
import { fonts, type as base } from '@resto/tokens'
import { useTheme, type ColorToken } from '@/theme'

const type = {
  ...base,
  headline: { fontFamily: fonts.medium, fontSize: 30, lineHeight: 36, letterSpacing: -0.75 },
  headlineS: { fontFamily: fonts.medium, fontSize: 26, lineHeight: 32, letterSpacing: -0.6 },
  displayXL: { fontFamily: fonts.display, fontSize: 96, lineHeight: 86, letterSpacing: -3.4, tabular: true },
  displayL: { fontFamily: fonts.display, fontSize: 60, lineHeight: 57, letterSpacing: -1.8, tabular: true },
  displayM: { fontFamily: fonts.display, fontSize: 36, lineHeight: 36, letterSpacing: -0.9, tabular: true },
  tableNum: { fontFamily: fonts.display, fontSize: 46, lineHeight: 40, letterSpacing: -1.8, tabular: true },
  editorialXL: { fontFamily: fonts.serif, fontSize: 54, lineHeight: 56, letterSpacing: -1.35 },
  editorial: { fontFamily: fonts.serif, fontSize: 26, lineHeight: 32, letterSpacing: -0.39 },
  editorialS: { fontFamily: fonts.serif, fontSize: 17, lineHeight: 26 },
}

export type TypeName = keyof typeof type

export type TProps = TextProps & { v?: TypeName; c?: ColorToken; color?: string; tabular?: boolean; align?: TextStyle['textAlign']; strike?: boolean; maxScale?: number }

export function T({ v = 'bodyS', c = 'ink', color, tabular, align, strike, maxScale, style, ...rest }: TProps) {
  const { c: theme } = useTheme()
  const s = type[v] as (typeof type)[TypeName] & { tabular?: boolean; uppercase?: boolean; letterSpacing?: number }
  return (
    <Text
      maxFontSizeMultiplier={maxScale}
      style={[
        {
          fontFamily: s.fontFamily,
          fontSize: s.fontSize,
          lineHeight: s.lineHeight,
          letterSpacing: s.letterSpacing,
          color: color ?? (theme[c] as string),
          textTransform: s.uppercase ? 'uppercase' : undefined,
          fontVariant: tabular || s.tabular ? ['tabular-nums'] : undefined,
          textAlign: align,
          textDecorationLine: strike ? 'line-through' : undefined,
        },
        style,
      ]}
      {...rest}
    />
  )
}
