import { useRef, useState } from 'react'
import { Pressable, View, useWindowDimensions } from 'react-native'
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { router } from 'expo-router'
import { ArrowRight } from '@/components/icons'
import { useStore } from '@resto/core'
import { useTheme } from '@/theme'
import { Scribble } from '@/components/brand'
import { BrandMark, Button, Food, T } from '@/components'
import { prefs } from '@/lib/storage'
import { useEnter } from '@/views/intro/stage'

type Slide = { arts: [string, string, string]; title: string; body: string }

const SLIDES: Slide[] = [
  { arts: ['Chicken thukpa', 'Chicken steam momo', 'Masala chiya'], title: 'Momo, chiya and a table waiting.', body: 'Book a table, order ahead and keep every bill in one place.' },
  { arts: ['Butter naan', 'Butter chicken', 'Mango lassi'], title: 'Order right from the table.', body: 'Scan the code on your table, send your order and watch it cook.' },
  { arts: ['Gulab jamun', 'Mutton biryani', 'Chicken sekuwa'], title: 'Points on every bill.', body: 'Points turn into rewards, and a treat lands in your offers on your birthday.' },
]

function Plate({ art, size }: { art: string; size: number }) {
  return <Food name={art} size={size * 1.2} />
}

const FAN: [number, number, number, number][] = [
  [-0.27, 34, 120, -12],
  [0, 0, 184, 0],
  [0.27, 40, 120, 12],
]

function Art3({ arts, i, x, w }: { arts: string[]; i: number; x: SharedValue<number>; w: number }) {
  return (
    <View style={{ width: w, height: 260, alignItems: 'center', justifyContent: 'center' }}>
      {FAN.map(([dx, dy, size, rot], k) => (
        <Piece key={k} k={k} i={i} x={x} w={w} dx={dx} dy={dy} size={size} rot={rot} art={arts[k]!} />
      ))}
    </View>
  )
}

function Piece({ k, i, x, w, dx, dy, size, rot, art }: { k: number; i: number; x: SharedValue<number>; w: number; dx: number; dy: number; size: number; rot: number; art: string }) {
  const speed = [0.35, 0.15, 0.5][k]!
  const a = useAnimatedStyle(() => {
    const d = x.value / w - i
    return {
      opacity: interpolate(Math.abs(d), [0, 0.6], [1, 0], Extrapolation.CLAMP),
      transform: [{ translateX: dx * w + d * w * speed }, { translateY: dy }, { rotate: `${rot}deg` }],
    }
  })
  return (
    <Animated.View style={[{ position: 'absolute', zIndex: k === 1 ? 2 : 1 }, a]}>
      <Plate art={art} size={size} />
    </Animated.View>
  )
}

function Copy({ s, i, x, w }: { s: Slide; i: number; x: SharedValue<number>; w: number }) {
  const a = useAnimatedStyle(() => {
    const d = x.value / w - i
    return { opacity: interpolate(Math.abs(d), [0, 0.5], [1, 0], Extrapolation.CLAMP), transform: [{ translateX: d * -40 }] }
  })
  return (
    <Animated.View style={[{ width: w, paddingHorizontal: 28, gap: 12 }, a]}>
      <T v="headline" style={{ fontSize: 40, lineHeight: 44, letterSpacing: -0.8 }}>{s.title}</T>
      <T v="body" c="ink-muted" style={{ fontSize: 17, lineHeight: 25 }}>{s.body}</T>
    </Animated.View>
  )
}

function Dot({ i, x, w, color }: { i: number; x: SharedValue<number>; w: number; color: string }) {
  const a = useAnimatedStyle(() => {
    const d = Math.abs(x.value / w - i)
    return { transform: [{ scaleX: interpolate(d, [0, 1], [3, 1], Extrapolation.CLAMP) }], opacity: interpolate(d, [0, 1], [1, 0.35], Extrapolation.CLAMP) }
  })
  return <Animated.View style={[{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }, a]} />
}

export default function Welcome() {
  const s = useStore()
  const { c } = useTheme()
  const { width: w } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const x = useSharedValue(0)
  const ref = useRef<Animated.ScrollView>(null)
  const [page, setPage] = useState(0)
  const last = SLIDES.length - 1
  const onPage = (p: number) => setPage(p)
  const at = useSharedValue(0)
  const onScroll = useAnimatedScrollHandler((e) => {
    x.value = e.contentOffset.x
    const p = Math.round(e.contentOffset.x / w)
    if (p !== at.value) {
      at.value = p
      scheduleOnRN(onPage, p)
    }
  })
  const head = useEnter(80)
  const foot = useEnter(260)
  const start = () => {
    prefs.set('welcomed', '1')
    router.replace('/sign-in')
  }
  const next = () => (page < last ? ref.current?.scrollTo({ x: (page + 1) * w }) : start())

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <Scribble />
      <Animated.View style={[{ paddingTop: insets.top + 12, paddingHorizontal: 20, height: insets.top + 64, flexDirection: 'row', alignItems: 'center', gap: 10 }, head]}>
        <BrandMark size={28} />
        <T v="cardTitle" style={{ flex: 1 }}>{s.settings.restaurant}</T>
        {page < last ? (
          <Pressable onPress={start} accessibilityRole="button" accessibilityLabel="Skip the intro" hitSlop={12} style={{ height: 40, justifyContent: 'center', paddingHorizontal: 8 }}>
            <T v="bodySM" c="ink-muted">Skip</T>
          </Pressable>
        ) : null}
      </Animated.View>
      <Animated.ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={16} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} accessibilityLabel={`Intro, page ${page + 1} of ${SLIDES.length}`}>
        {SLIDES.map((sl, i) => (
          <View key={i} style={{ width: w, justifyContent: 'center', gap: 40 }}>
            <Art3 arts={sl.arts} i={i} x={x} w={w} />
            <Copy s={sl} i={i} x={x} w={w} />
          </View>
        ))}
      </Animated.ScrollView>
      <Animated.View style={[{ paddingHorizontal: 24, paddingBottom: insets.bottom + 20, gap: 24 }, foot]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20, paddingLeft: 8, height: 8 }}>
          {SLIDES.map((sl, i) => <Dot key={i} i={i} x={x} w={w} color={c.ink} />)}
        </View>
        <Button block variant="primary" label={page < last ? 'Next' : 'Get started'} icon={(p) => <ArrowRight {...p} />} onPress={next} />
      </Animated.View>
    </View>
  )
}
