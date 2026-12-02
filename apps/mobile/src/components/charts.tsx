import { useEffect, useState } from 'react'
import { View, type LayoutChangeEvent } from 'react-native'
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg'
import Animated, { useAnimatedProps, useReducedMotion, useSharedValue, withTiming, Easing } from 'react-native-reanimated'
import { GestureDetector, usePanGesture, useTapGesture, useSimultaneousGestures } from 'react-native-gesture-handler'
import { scheduleOnRN } from 'react-native-worklets'
import { compactMoney } from '@resto/core'
import { duration, ease, radius, fonts, size } from '@resto/tokens'
import { useTheme } from '@/theme'
import { T } from './text'

const APath = Animated.createAnimatedComponent(Path)

function useWidth() {
  const [w, setW] = useState(0)
  return [w, (e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width))] as const
}

const niceStep = (v: number) => {
  if (v <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  const k = v / p
  return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * p
}

export function useMixColors() {
  const { c } = useTheme()
  return [c.accent, c['pop-sky'], c['pop-mint'], c['pop-butter'], c['pop-rose'], c['chart-2']]
}

export function AreaChart({ data, prev, labels = [], height = 220, format, axis = compactMoney, label, curLabel = 'This period', prevLabel = 'Period before' }: { data: number[]; prev?: number[]; labels?: string[]; height?: number; format: (n: number) => string; axis?: (n: number) => string; label: string; curLabel?: string; prevLabel?: string }) {
  const { c } = useTheme()
  const [W, onLayout] = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const n = data.length
  const padL = 44
  const padR = 8
  const padT = 12
  const padB = 28
  const PW = Math.max(1, W - padL - padR)
  const PH = height - padT - padB
  const raw = Math.max(1, ...data, ...(prev ?? []))
  const step = niceStep(raw / 4)
  const top = step * Math.ceil(raw / step)
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, k) => k * step)
  const x = (i: number) => padL + (n < 2 ? PW / 2 : (i / (n - 1)) * PW)
  const y = (v: number) => padT + PH - (v / top) * PH
  const path = (d: number[]) => d.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')
  const i = hover ?? n - 1
  const tx = x(i)
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(PW / 72))))
  const pick = (px: number) => {
    'worklet'
    return Math.min(n - 1, Math.max(0, Math.round(((px - padL) / PW) * (n - 1))))
  }
  const pan = usePanGesture({
    activateAfterLongPress: 120,
    onActivate: (e) => {
      'worklet'
      scheduleOnRN(setHover, pick(e.x))
    },
    onUpdate: (e) => {
      'worklet'
      scheduleOnRN(setHover, pick(e.x))
    },
    onFinalize: () => {
      'worklet'
      scheduleOnRN(setHover, null)
    },
  })
  const tap = useTapGesture({
    onActivate: (e) => {
      'worklet'
      scheduleOnRN(setHover, pick(e.x))
    },
  })
  const g = useSimultaneousGestures(pan, tap)
  const tipW = 168
  const tipLeft = tx + 12 + tipW > W ? tx - 12 - tipW : tx + 12
  return (
    <View onLayout={onLayout} style={{ height }} accessible accessibilityRole="image" accessibilityLabel={`${label}. Latest ${format(data[n - 1] ?? 0)}.`} accessibilityHint="Touch and drag to read each point.">
      {W > 0 && (
        <GestureDetector gesture={g}>
          <View>
            <Svg width={W} height={height}>
              {ticks.map((t) => (
                <Line key={`g${t}`} x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke={c['line-strong']} strokeOpacity={0.55} strokeDasharray={t === 0 ? undefined : '3 5'} />
              ))}
              {ticks.map((t) => (
                <SvgText key={`t${t}`} x={padL - 10} y={y(t) + 4} textAnchor="end" fontSize={11} fontFamily="HafferXH-Regular" fill={c['ink-faint']}>
                  {axis(t)}
                </SvgText>
              ))}
              {prev && <Path d={path(prev)} fill="none" stroke={c['pop-mint']} strokeWidth={1.5} strokeDasharray="4 5" strokeOpacity={0.75} />}
              <Path d={`${path(data)}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={c['pop-sky']} fillOpacity={0.14} />
              <Path d={path(data)} fill="none" stroke={c['pop-sky']} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {hover !== null && <Line x1={tx} x2={tx} y1={padT} y2={padT + PH} stroke={c['ink-muted']} />}
              {hover !== null && prev && <Circle cx={tx} cy={y(prev[i] ?? 0)} r={3.5} fill={c['pop-mint']} stroke={c.surface} strokeWidth={2} />}
              <Circle cx={tx} cy={y(data[i] ?? 0)} r={5} fill={c['pop-sky']} stroke={c.surface} strokeWidth={3} />
              {labels.map((l, k) =>
                k === n - 1 || (k % every === 0 && n - 1 - k >= every * 0.6) ? (
                  hover !== null && Math.abs(x(k) - tx) < 48 ? null : (
                    <SvgText key={`x${k}`} x={x(k)} y={height - 8} fontSize={11} fontFamily="HafferXH-Regular" fill={c['ink-faint']} textAnchor={k === 0 ? 'start' : k === n - 1 && hover === null ? 'end' : 'middle'}>
                      {l}
                    </SvgText>
                  )
                ) : null,
              )}
            </Svg>
            {hover !== null && (
              <>
                <View pointerEvents="none" style={{ position: 'absolute', left: tipLeft, top: padT, width: tipW, padding: 10, gap: 6, borderRadius: radius.sm, backgroundColor: c.surface, boxShadow: c['shadow-2'] }}>
                  <T v="caption" c="ink-muted">{labels[i]}</T>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: c['pop-sky'] }} />
                    <T v="caption" style={{ flex: 1 }}>{curLabel}</T>
                    <T v="caption" tabular style={{ fontFamily: fonts.medium }}>{format(data[i] ?? 0)}</T>
                  </View>
                  {prev && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: c['pop-mint'] }} />
                      <T v="caption" style={{ flex: 1 }}>{prevLabel}</T>
                      <T v="caption" tabular style={{ fontFamily: fonts.medium }}>{format(prev[i] ?? 0)}</T>
                    </View>
                  )}
                </View>
                <View pointerEvents="none" style={{ position: 'absolute', top: height - 24, left: Math.min(W - 80, Math.max(0, tx - 40)), width: 80, alignItems: 'center' }}>
                  <View style={{ paddingHorizontal: 8, height: 20, borderRadius: radius.pill, backgroundColor: c.ink, justifyContent: 'center' }}>
                    <T v="caption" color={c.canvas} style={{ fontSize: size.xs, lineHeight: 14 }} numberOfLines={1}>{labels[i]}</T>
                  </View>
                </View>
              </>
            )}
          </View>
        </GestureDetector>
      )}
    </View>
  )
}

export function Sparkline({ data, prev, height = 64 }: { data: number[]; prev?: number[]; height?: number }) {
  const { c } = useTheme()
  const [W, onLayout] = useWidth()
  const reduced = useReducedMotion()
  const progress = useSharedValue(reduced ? 1 : 0)
  useEffect(() => {
    progress.value = reduced ? 1 : withTiming(1, { duration: duration.countUp, easing: Easing.bezier(...ease.out) })
  }, [reduced, progress])
  const n = data.length
  const max = Math.max(1, ...data, ...(prev ?? []))
  const x = (i: number) => (n < 2 ? W / 2 : (i / (n - 1)) * W)
  const y = (v: number) => 6 + (height - 12) * (1 - v / max)
  const d = data.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')
  const len = W * 1.6 + height
  const props = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - progress.value) }))
  return (
    <View onLayout={onLayout} style={{ height }} accessibilityElementsHidden importantForAccessibility="no">
      {W > 0 && n > 0 && (
        <Svg width={W} height={height}>
          <Path d={`${d}L${x(n - 1)},${height}L0,${height}Z`} fill={c['accent-soft']} />
          {prev && <Path d={prev.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')} fill="none" stroke={c['line-strong']} strokeWidth={1.5} strokeDasharray="4 5" />}
          <APath d={d} fill="none" stroke={c.accent} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${len} ${len}`} animatedProps={props} />
          <Circle cx={x(n - 1)} cy={y(data[n - 1] ?? 0)} r={5} fill={c.accent} stroke={c.surface} strokeWidth={3} />
        </Svg>
      )}
    </View>
  )
}

export function Bars({ data, format, height = 180, label, highlight, curLabel = 'Sales', compareLabel = 'Before' }: { data: { label: string; value: number; compare?: number; tip?: string }[]; format: (n: number) => string; height?: number; label: string; highlight?: number; curLabel?: string; compareLabel?: string }) {
  const { c } = useTheme()
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...data.map((d) => Math.max(d.value, d.compare ?? 0)))
  const hi = highlight ?? data.reduce((b, d, i) => (d.value > (data[b]?.value ?? 0) ? i : b), 0)
  const sel = hover ?? hi
  const cur = data[sel]
  return (
    <View style={{ gap: 12 }} accessible={false}>
      {cur && (
        <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }} accessibilityLiveRegion="polite">
          <T v="caption" c="ink-muted">{cur.tip ?? cur.label}</T>
          <T v="caption" tabular style={{ fontFamily: fonts.medium }}>{`${curLabel} ${format(cur.value)}`}</T>
          {cur.compare !== undefined && <T v="caption" c="ink-muted" tabular>{`${compareLabel} ${format(cur.compare)}`}</T>}
        </View>
      )}
      <View style={{ height, flexDirection: 'row', gap: 6 }} accessibilityRole="image" accessibilityLabel={label}>
        {data.map((d, i) => (
          <View key={i} style={{ flex: 1, minWidth: 0, gap: 8 }} onTouchStart={() => setHover(i)}>
            <View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
              {d.compare !== undefined && <View style={{ position: 'absolute', bottom: 0, width: '100%', maxWidth: 28, height: `${(d.compare / max) * 100}%`, borderTopLeftRadius: 4, borderTopRightRadius: 4, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, backgroundColor: c['chart-4'] }} />}
              <View style={{ width: '100%', maxWidth: 28, height: `${d.value ? Math.max(1.5, (d.value / max) * 100) : 0}%`, borderTopLeftRadius: 4, borderTopRightRadius: 4, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, backgroundColor: i === hi ? (hover === i ? c['accent-ink'] : c.accent) : hover === i ? c['chart-2'] : c['chart-3'] }} />
            </View>
            <T v="caption" c="ink-faint" align="center" tabular numberOfLines={1} style={{ fontSize: size.xs, lineHeight: 16 }}>{d.label}</T>
          </View>
        ))}
      </View>
    </View>
  )
}

export function HBars({ data, format, chunks = 24 }: { data: { label: string; value: number; sub?: string }[]; format: (n: number) => string; chunks?: number }) {
  const { c } = useTheme()
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <View style={{ gap: 18 }}>
      {data.map((d, i) => {
        const on = Math.max(1, Math.round((d.value / max) * chunks))
        return (
          <View key={d.label} style={{ gap: 8 }} accessible accessibilityLabel={`${d.label}, ${format(d.value)}`}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <T v="bodyS" numberOfLines={1} style={{ flex: 1 }}>
                {d.label}
                {d.sub ? <T v="bodyS" c="ink-faint">{` · ${d.sub}`}</T> : null}
              </T>
              <T v="bodySM" tabular>{format(d.value)}</T>
            </View>
            <View style={{ flexDirection: 'row', gap: 3, height: 14 }}>
              {Array.from({ length: chunks }, (_, k) => <View key={k} style={{ flex: 1, borderRadius: 2, backgroundColor: k < on ? (i === 0 ? c.accent : c['chart-2']) : c['surface-3'] }} />)}
            </View>
          </View>
        )
      })}
    </View>
  )
}

export function Mix({ data, format }: { data: { label: string; value: number; color?: string }[]; format: (n: number) => string }) {
  const palette = useMixColors()
  const total = Math.max(1, data.reduce((a, d) => a + d.value, 0))
  const color = (i: number) => data[i]?.color ?? palette[i % palette.length]!
  return (
    <View style={{ gap: 20 }}>
      <View style={{ flexDirection: 'row', gap: 4 }} accessible accessibilityRole="image" accessibilityLabel={data.map((d) => `${d.label} ${Math.round((d.value / total) * 100)}%`).join(', ')}>
        {data.map((d, i) =>
          d.value > 0 ? (
            <View key={d.label} style={{ flexGrow: d.value, flexBasis: 0, gap: 6, minWidth: 8 }}>
              <T v="caption" c="ink-muted" tabular numberOfLines={1}>{`${Math.round((d.value / total) * 100)}%`}</T>
              <View style={{ height: 10, borderRadius: 3, backgroundColor: color(i) }} />
            </View>
          ) : null,
        )}
      </View>
      <View style={{ gap: 10 }}>
        {data.map((d, i) => (
          <View key={d.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color(i) }} />
            <T v="bodyS" style={{ flex: 1 }}>{d.label}</T>
            <T v="bodySM" tabular>{format(d.value)}</T>
            <T v="caption" c="ink-muted" tabular style={{ width: 40, textAlign: 'right' }}>{`${Math.round((d.value / total) * 100)}%`}</T>
          </View>
        ))}
      </View>
    </View>
  )
}

export function Heatmap({ rows, cols, values, format, label }: { rows: string[]; cols: string[]; values: number[][]; format: (n: number) => string; label: string }) {
  const { c } = useTheme()
  const max = Math.max(1, ...values.flat())
  let pr = 0
  let pc = 0
  values.forEach((r, i) => r.forEach((v, j) => v > (values[pr]?.[pc] ?? 0) && ((pr = i), (pc = j))))
  return (
    <View style={{ gap: 4 }} accessible accessibilityRole="image" accessibilityLabel={`${label}. Busiest is ${rows[pr]} at ${cols[pc]}, ${format(values[pr]?.[pc] ?? 0)}.`}>
      {rows.map((r, i) => (
        <View key={r} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <T v="caption" c="ink-faint" style={{ width: 32, fontSize: size.xs }}>{r}</T>
          {cols.map((col, j) => {
            const v = values[i]?.[j] ?? 0
            const peak = i === pr && j === pc
            return <View key={col} style={{ flex: 1, aspectRatio: 1, borderRadius: 3, backgroundColor: peak ? c.accent : c.ink, opacity: peak ? 1 : 0.04 + (v / max) * 0.72 }} />
          })}
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: 3, paddingLeft: 35 }}>
        {cols.map((col, j) => <T key={col} v="caption" c="ink-faint" align="center" style={{ flex: 1, fontSize: size.micro }} numberOfLines={1}>{j % 3 === 0 ? col : ''}</T>)}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 }}>
        <T v="caption" c="ink-faint">Quieter</T>
        {[0.06, 0.22, 0.4, 0.58, 0.76].map((k) => <View key={k} style={{ width: 14, height: 14, borderRadius: 3, backgroundColor: c.ink, opacity: k }} />)}
        <T v="caption" c="ink-faint">Busier</T>
      </View>
    </View>
  )
}
