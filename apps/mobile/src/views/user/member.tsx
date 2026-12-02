import { useEffect, type ReactNode } from 'react'
import { Image, View } from 'react-native'
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated'
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler'
import { scheduleOnRN } from 'react-native-worklets'
import Svg, { Circle, Rect } from 'react-native-svg'
import { fonts } from '@resto/tokens'
import { T } from '@/components'
import { Bit } from '@/components/brand'
import { haptic } from '@/lib/hooks'

const grain = require('../../../assets/images/grain.png')

type Skin = { bg: string; ink: string; soft: string; ring: string; grain: number }
const SKINS: Record<string, Skin> = {
  regular: { bg: '#0F3C65', ink: '#FFF2BA', soft: '#FFF2BAb3', ring: '#FFF2BA', grain: 0.35 },
  gold: { bg: '#F4D06F', ink: '#0F2236', soft: '#0F2236a6', ring: '#0F3C65', grain: 0.4 },
  black: { bg: '#171716', ink: '#F1F0EC', soft: '#FFF2BAcc', ring: '#FFF2BA', grain: 0.45 },
}

export type MemberCardProps = { name: string; handle?: string; points: number; tier: string; tierId: string; foot?: string; progress?: number; width: number; tilt?: boolean; sweep?: boolean; compact?: boolean; extra?: ReactNode }

export function MemberCard({ name, handle, points, tier, tierId, foot, progress, width, tilt = true, sweep = true, compact, extra }: MemberCardProps) {
  const reduced = useReducedMotion()
  const k = SKINS[tierId] ?? SKINS.regular!
  const h = compact ? width * 1.05 : width * 0.63
  const rx = useSharedValue(0)
  const ry = useSharedValue(0)
  const shine = useSharedValue(-1)
  useEffect(() => {
    if (!sweep || reduced) return
    shine.value = withDelay(500, withTiming(1, { duration: 1400, easing: Easing.bezier(0.22, 1, 0.36, 1) }))
  }, [sweep, reduced, shine])
  const pan = usePanGesture({
    enabled: tilt && !reduced,
    minDistance: 2,
    onActivate: () => {
      'worklet'
      scheduleOnRN(haptic.select)
    },
    onUpdate: (e) => {
      'worklet'
      ry.value = Math.max(-14, Math.min(14, (e.x / width - 0.5) * 28))
      rx.value = Math.max(-12, Math.min(12, -(e.y / h - 0.5) * 24))
    },
    onDeactivate: () => {
      'worklet'
      rx.value = withSpring(0, { damping: 14, stiffness: 160 })
      ry.value = withSpring(0, { damping: 14, stiffness: 160 })
    },
  })
  const card = useAnimatedStyle(() => ({ transform: [{ perspective: 900 }, { rotateX: `${rx.value}deg` }, { rotateY: `${ry.value}deg` }] }))
  const sheen = useAnimatedStyle(() => ({ opacity: interpolate(Math.min(1, Math.abs(shine.value + ry.value / 14)), [0, 1], [0.55, 0.12]), transform: [{ translateX: (shine.value + ry.value / 14) * width * 0.9 }, { rotate: '18deg' }] }))
  const glint = useAnimatedStyle(() => ({ transform: [{ translateX: ry.value * 3 }, { translateY: -rx.value * 3 }] }))
  const r = compact ? 22 : 26
  const big = compact ? 40 : 54
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ width, height: h, borderRadius: r, borderCurve: 'continuous', overflow: 'hidden', boxShadow: '0 1px 2px #00000033, 0 22px 40px -22px #000000aa' }, card]}>
        <Svg width={width} height={h} style={{ position: 'absolute' }}>
          <Rect width={width} height={h} fill={k.bg} />
          <Circle cx={width * 0.86} cy={h * (compact ? 0.78 : 0.62)} r={h * 0.42} fill="none" stroke={k.ring} strokeOpacity={0.22} strokeWidth={h * 0.07} />
          <Circle cx={width * 0.86} cy={h * (compact ? 0.78 : 0.62)} r={h * 0.27} fill="none" stroke={k.ring} strokeOpacity={0.14} strokeWidth={2} />
        </Svg>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -h * 0.2, bottom: -h * 0.2, left: width * 0.35, width: width * 0.28 }, sheen]}>
          <View style={{ flex: 1, backgroundColor: '#ffffff', opacity: 0.22 }} />
        </Animated.View>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', right: width * 0.1, top: h * 0.12 }, glint]}>
          <Bit size={34} color={k.ring} hole={k.bg} />
        </Animated.View>
        <Image source={grain} resizeMode="repeat" style={{ position: 'absolute', width, height: h, opacity: k.grain, mixBlendMode: 'overlay' }} />
        <View style={{ flex: 1, padding: compact ? 18 : 22, justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <T v="body" color={k.ink} style={{ fontFamily: fonts.display, fontSize: compact ? 17 : 20, lineHeight: 22, letterSpacing: -0.8 }}>puzzles</T>
            <View style={{ height: 22, paddingHorizontal: 9, borderRadius: 6, backgroundColor: k.ink, justifyContent: 'center', transform: [{ rotate: '-2deg' }] }}>
              <T v="caption" color={k.bg} style={{ fontFamily: fonts.medium, fontSize: 11, lineHeight: 13, letterSpacing: 0.6, textTransform: 'uppercase' }}>{tier}</T>
            </View>
          </View>
          {compact ? null : (
            <View>
              <T v="editorial" color={k.ink} numberOfLines={1} style={{ fontSize: 28, lineHeight: 34 }}>{name}</T>
              {handle ? <T v="bodyS" color={k.soft}>@{handle}</T> : null}
            </View>
          )}
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
              <View>
                <T v="body" color={k.ink} tabular style={{ fontFamily: fonts.display, fontSize: big, lineHeight: big * 0.92, letterSpacing: -big * 0.04 }}>{points}</T>
                <T v="caption" color={k.soft}>points</T>
              </View>
              {extra}
            </View>
            {progress !== undefined ? (
              <View style={{ height: 4, borderRadius: 2, backgroundColor: k.soft.slice(0, 7) + '33', overflow: 'hidden' }}>
                <View style={{ width: `${Math.max(4, progress * 100)}%`, height: '100%', borderRadius: 2, backgroundColor: k.ink }} />
              </View>
            ) : null}
            {foot ? <T v="caption" color={k.soft} numberOfLines={2}>{foot}</T> : null}
          </View>
        </View>
      </Animated.View>
    </GestureDetector>
  )
}
