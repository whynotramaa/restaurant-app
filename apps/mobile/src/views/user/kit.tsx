import { useEffect, useRef, useState, type ReactNode } from 'react'
import { TextInput, View, type LayoutChangeEvent, type TextInputProps } from 'react-native'
import Animated, { Easing, Extrapolation, interpolateColor, FadeIn, FadeInDown, ZoomIn, interpolate, withDelay, withRepeat, withSequence, withSpring, useAnimatedProps, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated'
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler'
import { scheduleOnRN } from 'react-native-worklets'
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg'
import { Check, Flame, Leaf } from '@/components/icons'
import { fonts, radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Food, Press, T } from '@/components'
import { haptic, mix, useLayout } from '@/lib/hooks'

function Slot({ i, size, offset, horizontal, children }: { i: number; size: number; offset: SharedValue<number>; horizontal?: boolean; children: ReactNode }) {
  const a = useAnimatedStyle(() => {
    const d = Math.abs(offset.value / size - i)
    return {
      opacity: interpolate(d, [0, 1, 2.5], [1, 0.45, 0.12], Extrapolation.CLAMP),
      transform: [{ perspective: 600 }, { scale: interpolate(d, [0, 1, 2], [1, 0.78, 0.62], Extrapolation.CLAMP) }, horizontal ? { translateY: interpolate(d, [0, 2], [0, 10], Extrapolation.CLAMP) } : { rotateX: `${interpolate(offset.value / size - i, [-2, 0, 2], [50, 0, -50], Extrapolation.CLAMP)}deg` }],
    }
  })
  return <Animated.View style={[{ width: horizontal ? size : undefined, height: horizontal ? undefined : size, alignItems: 'center', justifyContent: 'center' }, a]}>{children}</Animated.View>
}

export function Wheel<V>({ values, value, onChange, label, horizontal, size = 56, rows = 5, render }: { values: V[]; value: V; onChange: (v: V) => void; label: string; horizontal?: boolean; size?: number; rows?: number; render: (v: V, active: boolean) => ReactNode }) {
  const { c } = useTheme()
  const [box, setBox] = useState(0)
  const start = Math.max(0, values.indexOf(value))
  const offset = useSharedValue(start * size)
  const last = useSharedValue(start)
  const ref = useRef<Animated.ScrollView>(null)
  const pick = (i: number) => {
    haptic.select()
    onChange(values[i]!)
  }
  const onScroll = useAnimatedScrollHandler((e) => {
    offset.value = horizontal ? e.contentOffset.x : e.contentOffset.y
    const i = Math.min(values.length - 1, Math.max(0, Math.round(offset.value / size)))
    if (i !== last.value) {
      last.value = i
      scheduleOnRN(pick, i)
    }
  })
  const span = horizontal ? box : size * rows
  const pad = Math.max(0, (span - size) / 2)
  const step = (d: number) => {
    const i = Math.min(values.length - 1, Math.max(0, start + d))
    ref.current?.scrollTo(horizontal ? { x: i * size } : { y: i * size })
  }
  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setBox(e.nativeEvent.layout.width)}
      style={{ height: horizontal ? undefined : span, alignSelf: 'stretch' }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: String(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      <View pointerEvents="none" style={horizontal ? { position: 'absolute', top: 0, bottom: 0, left: pad, width: size, borderRadius: radius.md, backgroundColor: c['surface-2'] } : { position: 'absolute', left: 0, right: 0, top: pad, height: size, borderRadius: radius.sm, backgroundColor: c['surface-2'] }} />
      {(!horizontal || box > 0) && (
        <Animated.ScrollView
          ref={ref}
          horizontal={horizontal}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          snapToInterval={size}
          decelerationRate="fast"
          scrollEventThrottle={16}
          onScroll={onScroll}
          contentOffset={horizontal ? { x: start * size, y: 0 } : { x: 0, y: start * size }}
          contentContainerStyle={horizontal ? { paddingHorizontal: pad } : { paddingVertical: pad }}
        >
          {values.map((v, i) => (
            <Slot key={i} i={i} size={size} offset={offset} horizontal={horizontal}>
              {render(v, v === value)}
            </Slot>
          ))}
        </Animated.ScrollView>
      )}
    </View>
  )
}

const ACircle = Animated.createAnimatedComponent(Circle)

const AEllipse = Animated.createAnimatedComponent(Ellipse)
const REEL = [['juju-dhau', 'sweet-lassi', 'yomari'], ['chicken-steam-momo', 'thakali-khana-set-veg', 'chicken-thukpa'], ['jhol-momo-chicken', 'chicken-sekuwa', 'buff-choila'], ['c-momo-buff', 'chicken-chilli', 'buff-sukuti']]

function Ember({ i, h, w }: { i: number; h: SharedValue<number>; w: number }) {
  const reduced = useReducedMotion()
  const t = useSharedValue(0)
  useEffect(() => {
    if (reduced) return
    t.value = withDelay(i * 260, withRepeat(withTiming(1, { duration: 1500 + (i % 3) * 300, easing: Easing.out(Easing.quad) }), -1, false))
  }, [t, i, reduced])
  const x0 = w / 2 + ((i * 37) % 90) - 45
  const a = useAnimatedStyle(() => ({ opacity: interpolate(h.value, [0.3, 1], [0, 1], Extrapolation.CLAMP) * (1 - t.value), transform: [{ translateX: x0 + Math.sin(t.value * 6 + i) * 8 }, { translateY: 120 - t.value * (90 + h.value * 50) }, { scale: 1 - t.value * 0.6 }] }))
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: 5, height: 5, borderRadius: 3, backgroundColor: i % 2 ? '#FFD45C' : '#FF8A3D' }, a]} />
}

function Tongue({ i, h, color, size }: { i: number; h: SharedValue<number>; color: string; size: number }) {
  const reduced = useReducedMotion()
  const t = useSharedValue(0)
  useEffect(() => {
    if (reduced) return
    t.value = withDelay(i * 120, withRepeat(withSequence(withTiming(1, { duration: 240 + i * 40, easing: Easing.inOut(Easing.quad) }), withTiming(-1, { duration: 280 + i * 30, easing: Easing.inOut(Easing.quad) })), -1, true))
  }, [t, i, reduced])
  const from = [0.05, 0.3, 0.6][i]!
  const a = useAnimatedStyle(() => {
    const k = interpolate(h.value, [from, Math.min(1, from + 0.35)], [0, 1], Extrapolation.CLAMP)
    return { opacity: k, transformOrigin: 'bottom', transform: [{ scaleY: k * (0.8 + h.value * 0.45) * (1 + t.value * 0.08) }, { scaleX: k * (1 - t.value * 0.05) }, { rotate: `${t.value * 5}deg` }] }
  })
  return (
    <Animated.View style={[{ marginHorizontal: -size * 0.16 }, a]}>
      <Flame size={size} color={color} fill={color} strokeWidth={1.2} />
    </Animated.View>
  )
}

export function Heat({ value, onChange, levels, label }: { value: number; onChange: (v: number) => void; levels: { title: string; sub: string }[]; label: string }) {
  const { c } = useTheme()
  const reduced = useReducedMotion()
  const { width: sw } = useLayout()
  const n = levels.length
  const [w, setW] = useState(0)
  const R = 26
  const span = Math.max(1, w - R * 2)
  const h = useSharedValue(value / (n - 1))
  const last = useSharedValue(value)
  const glow = useSharedValue(0)
  useEffect(() => {
    if (reduced) return
    glow.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), -1, true)
  }, [glow, reduced])
  const pick = (i: number) => {
    haptic.level(i)
    onChange(i)
  }
  const set = (i: number) => {
    const k = Math.min(n - 1, Math.max(0, i))
    h.value = reduced ? k / (n - 1) : withSpring(k / (n - 1), { damping: 18, stiffness: 220 })
    if (k !== value) pick(k)
  }
  const pan = usePanGesture({
    minDistance: 0,
    onUpdate: (e) => {
      'worklet'
      const v = Math.min(1, Math.max(0, (e.x - R) / span))
      h.value = v
      const k = Math.round(v * (n - 1))
      if (k !== last.value) {
        last.value = k
        scheduleOnRN(pick, k)
      }
    },
    onDeactivate: () => {
      'worklet'
      h.value = withSpring(last.value / (n - 1), { damping: 18, stiffness: 220 })
    },
  })
  const coil = useAnimatedProps(() => ({ stroke: interpolateColor(h.value, [0, 0.35, 0.7, 1], ['#4a4944', '#8a3b1c', '#ff6a2a', '#ffb347']) }))
  const halo = useAnimatedStyle(() => ({ opacity: interpolate(h.value, [0, 1], [0, 0.85]) * (0.8 + glow.value * 0.2), transform: [{ scale: 0.7 + h.value * 0.5 + glow.value * 0.04 }] }))
  const shimmer = useAnimatedStyle(() => ({ opacity: interpolate(h.value, [0.3, 1], [0, 0.5], Extrapolation.CLAMP), transform: [{ translateY: -glow.value * 6 }, { scaleX: 1 + glow.value * 0.04 }] }))
  const leaf = useAnimatedStyle(() => ({ opacity: interpolate(h.value, [0, 0.2], [1, 0], Extrapolation.CLAMP), transform: [{ scale: interpolate(h.value, [0, 0.2], [1, 0.6], Extrapolation.CLAMP) }] }))
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: h.value * span }, { scale: 1 + glow.value * 0.04 * h.value }] }))
  const fill = useAnimatedStyle(() => ({ width: R * 2 + h.value * span }))
  const thumbBg = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(h.value, [0, 0.35, 0.7, 1], [c['pop-mint'], c['pop-butter'], c.accent, c['pop-rose']]) }))
  const item = 112
  const reelW = sw - 40
  const reel = useAnimatedStyle(() => ({ transform: [{ translateX: reelW / 2 - item / 2 - h.value * (n - 1) * (item * 3 + 24) - item - 12 }] }))
  const lv = levels[value]
  return (
    <View style={{ alignSelf: 'stretch', gap: 22 }}>
      <View style={{ height: 210, borderRadius: radius.lg, backgroundColor: '#151514', overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 18 }}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', bottom: -90, width: 320, height: 320 }, halo]}>
          <Svg width={320} height={320}>
            {[160, 118, 78].map((r, i) => <Circle key={r} cx={160} cy={160} r={r} fill="#FF6A2A" fillOpacity={[0.12, 0.18, 0.3][i]} />)}
          </Svg>
        </Animated.View>
        {Array.from({ length: 8 }, (_, i) => <Ember key={i} i={i} h={h} w={sw - 40} />)}
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', bottom: 70, width: 160, height: 60 }, shimmer]}>
          <Svg width={160} height={60}>
            {[0, 1, 2].map((i) => <Path key={i} d={`M${30 + i * 50} 60 C${10 + i * 50} 45 ${50 + i * 50} 30 ${30 + i * 50} 15 S ${40 + i * 50} 0 ${30 + i * 50} -5`} stroke="#ffffff" strokeOpacity={0.35} strokeWidth={2} fill="none" strokeLinecap="round" />)}
          </Svg>
        </Animated.View>
        <View style={{ position: 'absolute', bottom: 56, flexDirection: 'row', alignItems: 'flex-end' }}>
          <Tongue i={0} h={h} size={64} color={c['pop-butter']} />
          <Tongue i={1} h={h} size={92} color={c.accent} />
          <Tongue i={2} h={h} size={64} color={c['pop-rose']} />
        </View>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', bottom: 70 }, leaf]}>
          <Leaf size={64} color={c['pop-mint']} fill={mix(c['pop-mint'], '#151514', 0.35)} strokeWidth={1.4} />
        </Animated.View>
        <Svg width={220} height={56} viewBox="0 0 220 56">
          <Ellipse cx={110} cy={30} rx={108} ry={24} fill="#252523" />
          <Ellipse cx={110} cy={26} rx={104} ry={22} fill="#2f2f2c" />
          <AEllipse cx={110} cy={26} rx={84} ry={17} fill="none" strokeWidth={5} strokeOpacity={1} animatedProps={coil} />
          <AEllipse cx={110} cy={26} rx={60} ry={12} fill="none" strokeWidth={5} strokeOpacity={0.88} animatedProps={coil} />
          <AEllipse cx={110} cy={26} rx={36} ry={7} fill="none" strokeWidth={5} strokeOpacity={0.76} animatedProps={coil} />
          <Ellipse cx={110} cy={26} rx={12} ry={3} fill="#151514" />
        </Svg>
      </View>
      <Animated.View key={value} entering={reduced ? undefined : FadeIn.duration(180)} style={{ alignItems: 'center', gap: 2 }}>
        <T v="displayM" align="center">{lv?.title}</T>
        <T v="body" c="ink-muted" align="center">{lv?.sub}</T>
      </Animated.View>
      <View style={{ height: item, overflow: 'hidden', marginHorizontal: -4 }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no">
        <Animated.View style={[{ flexDirection: 'row', gap: 12 }, reel]}>
          {REEL.flat().map((f, i) => (
            <View key={i} style={{ width: item, height: item, borderRadius: item / 2, overflow: 'hidden', backgroundColor: c['surface-2'], opacity: Math.floor(i / 3) === value ? 1 : 0.35, marginRight: i % 3 === 2 ? 12 : 0 }}>
              <Food name={f} size={item} />
            </View>
          ))}
        </Animated.View>
      </View>
      <GestureDetector gesture={pan}>
        <View
          onLayout={(e) => setW(e.nativeEvent.layout.width)}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityValue={{ text: lv?.title }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => set(value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
          style={{ height: 64, borderRadius: radius.pill, backgroundColor: c['surface-2'], borderWidth: 1, borderColor: c.line, justifyContent: 'center', overflow: 'hidden' }}
        >
          <Animated.View style={[{ position: 'absolute', left: 5, top: 5, bottom: 5, borderRadius: radius.pill, overflow: 'hidden' }, fill]}>
            <View style={{ flex: 1, backgroundColor: [c['pop-mint'], c['pop-butter'], c['pop-rose'], '#E5562B'][value] }} />
          </Animated.View>
          {w > 0 && levels.map((_, i) => <View key={i} pointerEvents="none" style={{ position: 'absolute', left: R + (i * span) / (n - 1) - 2, width: 4, height: 4, borderRadius: 2, backgroundColor: c['ink-faint'] }} />)}
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 5, width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px -2px #00000066' }, thumb, thumbBg]}>
            <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' }}>
              {value === 0 ? <Leaf size={22} color="#1b1206" /> : <Flame size={22} color="#1b1206" fill={value > 1 ? '#1b1206' : 'none'} />}
            </View>
          </Animated.View>
        </View>
      </GestureDetector>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8 }}>
        {levels.map((l, i) => (
          <Press key={l.title} onPress={() => set(i)} scale={0.94} hitSlop={8} accessibilityLabel={l.title}>
            <T v="caption" c={i === value ? 'ink' : 'ink-faint'}>{l.title}</T>
          </Press>
        ))}
      </View>
    </View>
  )
}

export function PartyTable({ value }: { value: number }) {
  const { c } = useTheme()
  const reduced = useReducedMotion()
  const size = 230
  const seats = Math.min(value, 12)
  const r = 88
  return (
    <View style={{ width: size, height: size, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no">
      {Array.from({ length: seats }, (_, i) => {
        const a = (i / seats) * Math.PI * 2 - Math.PI / 2
        return (
          <Animated.View key={`${seats}-${i}`} entering={reduced ? undefined : ZoomIn.springify().damping(14).delay(i * 30)} style={{ position: 'absolute', left: size / 2 + Math.cos(a) * r - 16, top: size / 2 + Math.sin(a) * r - 16, width: 32, height: 32, borderRadius: 16, backgroundColor: c.accent, borderWidth: 3, borderColor: c.canvas, transform: [{ rotate: `${(a * 180) / Math.PI + 90}deg` }] }}>
            <View style={{ position: 'absolute', top: 5, left: 7, width: 12, height: 5, borderRadius: 3, backgroundColor: '#ffffff', opacity: 0.45 }} />
          </Animated.View>
        )
      })}
      <View style={{ width: 128, height: 128, borderRadius: 64, backgroundColor: c.surface, borderWidth: 1, borderColor: c['line-strong'], alignItems: 'center', justifyContent: 'center', boxShadow: '0 18px 30px -18px #00000080' }}>
        <View style={{ position: 'absolute', width: 104, height: 104, borderRadius: 52, borderWidth: 1, borderColor: c.line }} />
        <T v="displayL" tabular style={{ fontSize: 56, lineHeight: 56 }}>{value}</T>
        <T v="caption" c="ink-muted">{value === 1 ? 'just me' : 'guests'}</T>
      </View>
    </View>
  )
}

export function Ring({ value, size = 168, stroke = 14, children }: { value: number; size?: number; stroke?: number; children?: ReactNode }) {
  const { c } = useTheme()
  const R = (size - stroke) / 2
  const C = 2 * Math.PI * R
  const t = useSharedValue(0)
  const reduced = useReducedMotion()
  useEffect(() => {
    t.value = reduced ? Math.min(1, value) : withTiming(Math.min(1, value), { duration: 700, easing: Easing.bezier(0.23, 1, 0.32, 1) })
  }, [value, t, reduced])
  const arc = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - t.value) }))
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={R} stroke={c['surface-3']} strokeWidth={stroke} fill="none" />
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <ACircle cx={size / 2} cy={size / 2} r={R} stroke={c.accent} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={C} animatedProps={arc} />
        </G>
      </Svg>
      {children}
    </View>
  )
}

function CardSlot({ i, w, offset, children }: { i: number; w: number; offset: SharedValue<number>; children: ReactNode }) {
  const a = useAnimatedStyle(() => {
    const d = offset.value / w - i
    return {
      opacity: interpolate(Math.abs(d), [0, 1], [1, 0.4], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(Math.abs(d), [0, 1], [1, 0.86], Extrapolation.CLAMP) }, { rotate: `${interpolate(d, [-1, 0, 1], [3, 0, -3], Extrapolation.CLAMP)}deg` }],
    }
  })
  return <Animated.View style={[{ width: w, alignItems: 'center' }, a]}>{children}</Animated.View>
}

function Dots({ n, at }: { n: number; at: number }) {
  const { c } = useTheme()
  return (
    <View pointerEvents="none" style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, paddingTop: 4 }}>
      {Array.from({ length: n }, (_, i) => (
        <Animated.View key={i} style={{ width: i === at ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i === at ? c.accent : c['surface-3'], transitionProperty: ['width', 'backgroundColor'], transitionDuration: 220 }} />
      ))}
    </View>
  )
}

export function Carousel<V>({ items, index, onIndex, render, label, card = 0.82 }: { items: V[]; index: number; onIndex: (i: number) => void; render: (v: V, i: number, active: boolean) => ReactNode; label: string; card?: number }) {
  const { width } = useLayout()
  const { gutter } = useLayout()
  const w = Math.round(width * card)
  const offset = useSharedValue(index * w)
  const last = useSharedValue(index)
  const here = useRef(index)
  const ref = useRef<Animated.ScrollView>(null)
  const settle = (i: number) => {
    here.current = i
    onIndex(i)
  }
  useEffect(() => {
    if (index !== here.current) {
      here.current = index
      ref.current?.scrollTo({ x: index * w })
    }
  }, [index, w])
  const onScroll = useAnimatedScrollHandler((e) => {
    offset.value = e.contentOffset.x
    const i = Math.min(items.length - 1, Math.max(0, Math.round(e.contentOffset.x / w)))
    if (i !== last.value) {
      last.value = i
      scheduleOnRN(settle, i)
    }
  })
  return (
    <View
      style={{ marginHorizontal: -gutter }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const i = Math.min(items.length - 1, Math.max(0, index + (e.nativeEvent.actionName === 'increment' ? 1 : -1)))
        ref.current?.scrollTo({ x: i * w })
      }}
    >
      <Animated.ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={w}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={onScroll}
        contentOffset={{ x: index * w, y: 0 }}
        contentContainerStyle={{ paddingHorizontal: (width - w) / 2, paddingVertical: 12 }}
      >
        {items.map((v, i) => (
          <CardSlot key={i} i={i} w={w} offset={offset}>
            {render(v, i, i === index)}
          </CardSlot>
        ))}
      </Animated.ScrollView>
      {items.length > 1 ? <Dots n={items.length} at={index} /> : null}
    </View>
  )
}

export type Pick<V extends string> = { value: V; label: string; name?: string; icon?: (p: { size: number; color: string }) => ReactNode }

export function PickGrid<V extends string>({ items, value, onChange, label, single, cols = 3 }: { items: Pick<V>[]; value: V[]; onChange: (v: V[]) => void; label: string; single?: boolean; cols?: number }) {
  const { c } = useTheme()
  const reduced = useReducedMotion()
  const [w, setW] = useState(0)
  const gap = 12
  const tw = w ? (w - gap * (cols - 1)) / cols : 0
  const disc = Math.min(104, tw - 8)
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessibilityLabel={label} accessibilityRole={single ? 'radiogroup' : undefined} style={{ alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', columnGap: gap, rowGap: 20 }}>
      {tw > 0 &&
        items.map((it, i) => {
          const on = value.includes(it.value)
          return (
            <Animated.View key={it.value} entering={reduced ? undefined : FadeInDown.delay(Math.min(i, 9) * 30).duration(240)} style={{ width: tw }}>
              <Press
                onPress={() => onChange(single ? [it.value] : on ? value.filter((x) => x !== it.value) : [...value, it.value])}
                scale={0.94}
                accessibilityRole={single ? 'radio' : 'checkbox'}
                accessibilityState={single ? { selected: on } : { checked: on }}
                accessibilityLabel={it.label}
                style={{ alignItems: 'center', gap: 8 }}
              >
                <Animated.View style={{ width: disc, height: disc, borderRadius: disc / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c['accent-soft'] : c['surface-2'], borderWidth: 2, borderColor: on ? c.accent : 'transparent', transitionProperty: ['backgroundColor', 'borderColor'], transitionDuration: 180 }}>
                  {it.name ? <Food name={it.name} size={disc - 10} /> : it.icon?.({ size: disc * 0.4, color: on ? c['accent-ink'] : c['ink-muted'] })}
                  {on ? (
                    <Animated.View entering={reduced ? undefined : ZoomIn.duration(180)} style={{ position: 'absolute', top: 0, right: 0, width: 26, height: 26, borderRadius: 13, backgroundColor: c.accent, borderWidth: 2, borderColor: c.canvas, alignItems: 'center', justifyContent: 'center' }}>
                      <Check size={13} color={c['on-accent']} strokeWidth={3} />
                    </Animated.View>
                  ) : null}
                </Animated.View>
                <T v="bodySM" align="center" numberOfLines={2} color={on ? c['accent-ink'] : c.ink}>{it.label}</T>
              </Press>
            </Animated.View>
          )
        })}
    </View>
  )
}

export function BigText({ prefix, ...p }: TextInputProps & { prefix?: string }) {
  const { c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', borderBottomWidth: 2, borderBottomColor: p.value ? c.accent : c.line, paddingBottom: 8 }}>
      {prefix ? <T v="headline" c="ink-muted">{prefix}</T> : null}
      <TextInput placeholderTextColor={c['ink-faint']} selectionColor={c.accent} {...p} style={{ flexShrink: 1, minWidth: 120, textAlign: 'center', fontFamily: fonts.medium, fontSize: 32, lineHeight: 40, letterSpacing: -0.6, color: c.ink, paddingVertical: 4 }} />
    </View>
  )
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const monthDayLabel = (md?: string) => (md ? `${Number(md.slice(3))} ${MONTHS[Number(md.slice(0, 2)) - 1]}` : '')
