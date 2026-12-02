import { useEffect } from 'react'
import { Image, Text, View, useWindowDimensions } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import Svg, { Circle, Path, Rect } from 'react-native-svg'
import { useTheme } from '@/theme'
import { scheduleOnRN } from 'react-native-worklets'
import { fonts, themes } from '@resto/tokens'

const BRAND = '#0F3C65'
const MILK = '#FFF2BA'
const INK = themes.evening.canvas
const grain = require('../../assets/images/grain.png')

export function Bit({ size, color, hole }: { size: number; color: string; hole: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx={50} cy={50} r={30} fill={color} />
      <Rect x={42} y={42} width={16} height={16} fill={hole} />
      <Rect x={56} y={47} width={32} height={6} fill={hole} />
    </Svg>
  )
}

const DOODLES = [
  'M18 70c14-22 40-22 46 0s-30 26-34 6 26-40 52-24',
  'M300 40c10 10 30 8 34-6s-18-20-22-4 20 30 44 18',
  'M330 210l40 28M338 196l40 28',
  'M24 300c20-10 26 10 14 18s-22-14-2-26 40 6 30 26',
  'M40 420h70M40 434h52',
  'M318 380c-8-20 10-34 26-24s6 34-14 30-22-30 4-44',
  'M58 560c12 0 12-14 24-14s12 14 24 14 12-14 24-14 12 14 24 14',
  'M300 560a26 22 0 1 0 52 0a26 22 0 1 0-52 0M310 548c8-10 24-10 32 0',
  'M40 690c24-30 60-30 70 0M60 686c0-10 30-10 30 0',
  'M296 680l14 14m0-14l-14 14M340 720l10 10m0-10l-10 10',
  'M180 110c0-14 12-14 12-28s-12-14-12-28M206 110c0-14 12-14 12-28s-12-14-12-28',
  'M170 760c20-18 50-18 70 0',
]

export function Scribble({ opacity = 0.07 }: { opacity?: number }) {
  const c = useTheme().c
  return (
    <Svg pointerEvents="none" width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity }}>
      {DOODLES.map((d, i) => <Path key={i} d={d} stroke={c.ink} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
      <Circle cx={360} cy={120} r={4} fill={c.ink} />
      <Circle cx={60} cy={210} r={3} fill={c.ink} />
      <Circle cx={250} cy={640} r={4} fill={c.ink} />
    </Svg>
  )
}

function Mark({ size }: { size: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.225, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: BRAND, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="image" accessibilityLabel="Puzzles">
      <Bit size={size} color={MILK} hole={BRAND} />
      <Image source={grain} resizeMode="repeat" style={{ position: 'absolute', top: 0, left: 0, width: size, height: size, opacity: 0.35, mixBlendMode: 'overlay' }} />
    </View>
  )
}

export function Logo({ size = 40 }: { size?: number }) {
  return <Mark size={size} />
}

function Ripple({ delay, size }: { delay: number; size: number }) {
  const t = useSharedValue(0)
  useEffect(() => {
    t.set(withDelay(delay, withTiming(1, { duration: 1100, easing: Easing.bezier(0.23, 1, 0.32, 1) })))
  }, [t, delay])
  const a = useAnimatedStyle(() => ({ opacity: (1 - t.value) * 0.5, transform: [{ scale: 0.5 + t.value * 1.4 }] }))
  return <Animated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 1.5, borderColor: MILK }, a]} />
}

function Letter({ ch, i }: { ch: string; i: number }) {
  const t = useSharedValue(0)
  useEffect(() => {
    t.set(withDelay(560 + i * 34, withTiming(1, { duration: 420, easing: Easing.bezier(0.23, 1, 0.32, 1) })))
  }, [t, i])
  const a = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ translateY: (1 - t.value) * 22 }, { rotate: `${(1 - t.value) * 8}deg` }] }))
  return <Animated.Text style={[{ fontFamily: fonts.display, fontSize: 44, color: themes.evening.ink, letterSpacing: -1.3 }, a]}>{ch}</Animated.Text>
}

export function Splash({ onDone }: { onDone: () => void }) {
  const { width } = useWindowDimensions()
  const reduced = useReducedMotion()
  const size = (width * 640) / 1024
  const lift = useSharedValue(0)
  const out = useSharedValue(0)

  useEffect(() => {
    const ease = Easing.bezier(0.23, 1, 0.32, 1)
    if (reduced) {
      out.set(withDelay(300, withTiming(1, { duration: 200 }, (f) => f && scheduleOnRN(onDone))))
      return
    }
    lift.set(withDelay(420, withTiming(1, { duration: 520, easing: Easing.bezier(0.77, 0, 0.175, 1) })))
    out.set(withDelay(1560, withTiming(1, { duration: 380, easing: ease }, (f) => f && scheduleOnRN(onDone))))
  }, [reduced, out, lift, onDone])

  const wrap = useAnimatedStyle(() => ({ opacity: 1 - out.value }))
  const stage = useAnimatedStyle(() => ({ transform: [{ scale: 1 + out.value * 0.08 }] }))
  const mark = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.value * size * 0.22 }, { scale: 1 - lift.value * 0.5 }] }))

  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', inset: 0, backgroundColor: INK, alignItems: 'center', justifyContent: 'center' }, wrap]}>
      <Animated.View style={[{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }, stage]}>
        {reduced ? null : (
          <View style={{ position: 'absolute', alignItems: 'center', justifyContent: 'center', transform: [{ translateY: -size * 0.22 }] }}>
            <Ripple delay={700} size={size * 0.6} />
            <Ripple delay={860} size={size * 0.6} />
          </View>
        )}
        <Animated.View style={mark}>
          <Mark size={size * 0.62} />
        </Animated.View>
        <View style={{ position: 'absolute', top: '50%', marginTop: size * 0.12, alignItems: 'center' }}>
          <View style={{ flexDirection: 'row' }}>{reduced ? <Text style={{ fontFamily: fonts.display, fontSize: 44, color: themes.evening.ink, letterSpacing: -1.3 }}>Puzzles</Text> : 'Puzzles'.split('').map((ch, i) => <Letter key={i} ch={ch} i={i} />)}</View>
        </View>
      </Animated.View>
    </Animated.View>
  )
}
