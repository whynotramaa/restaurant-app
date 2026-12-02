import { useState, type ReactNode } from 'react'
import { View } from 'react-native'
import Svg, { Ellipse, G, Polygon, Rect, Text as SvgText } from 'react-native-svg'
import { stateToken, stateWord, type DiningTable } from '@resto/core'
import { fonts } from '@resto/tokens'
import { useTheme } from '@/theme'
import { IconDisc, Press, statusIcon, T, useTone } from '@/components'
import { BellRing, GlassWater, Receipt } from '@/components/icons'
import { mix } from '@/lib/hooks'

const K = 0.866
const H = 22
const SEAT = 11
const P = (x: number, y: number, z = 0) => [(x - y) * K, (x + y) * 0.5 - z] as const
const pts = (list: (readonly [number, number])[]) => list.map((p) => p.join(',')).join(' ')

const dims = (t: DiningTable) => {
  if (t.shape === 'round') return { w: 56 + t.seats * 4, d: 56 + t.seats * 4 }
  if (t.shape === 'long') return t.rot === 90 ? { w: 64, d: 40 + t.seats * 16 } : { w: 40 + t.seats * 16, d: 64 }
  return { w: 76, d: 76 }
}

function Box({ x, y, w, d, h, top, side, front, stroke }: { x: number; y: number; w: number; d: number; h: number; top: string; side: string; front: string; stroke?: string }) {
  const a = x - w / 2
  const b = x + w / 2
  const c = y - d / 2
  const e = y + d / 2
  return (
    <G>
      <Polygon points={pts([P(b, c, h), P(b, e, h), P(b, e), P(b, c)])} fill={side} />
      <Polygon points={pts([P(a, e, h), P(b, e, h), P(b, e), P(a, e)])} fill={front} />
      <Polygon points={pts([P(a, c, h), P(b, c, h), P(b, e, h), P(a, e, h)])} fill={top} stroke={stroke} strokeWidth={stroke ? 3 : 0} strokeLinejoin="round" />
    </G>
  )
}

function Drum({ x, y, r, h, top, side, stroke }: { x: number; y: number; r: number; h: number; top: string; side: string; stroke?: string }) {
  const [cx, cy] = P(x, y)
  const rx = r * K * Math.SQRT2
  const ry = r * 0.5 * Math.SQRT2
  return (
    <G>
      <Ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={side} />
      <Rect x={cx - rx} y={cy - h} width={rx * 2} height={h} fill={side} />
      <Ellipse cx={cx} cy={cy - h} rx={rx} ry={ry} fill={top} stroke={stroke} strokeWidth={stroke ? 3 : 0} />
    </G>
  )
}

export function IsoFloor({ tables, selected, onPick, label, badge }: { tables: DiningTable[]; selected: string | null; onPick: (id: string) => void; label: (t: DiningTable) => string; badge?: (t: DiningTable) => string | undefined }) {
  const { c } = useTheme()
  const toneOf = useTone()
  const [w, setW] = useState(0)
  if (!tables.length) return null
  const pad = 110
  const x0 = Math.min(...tables.map((t) => t.x)) - pad
  const x1 = Math.max(...tables.map((t) => t.x)) + pad
  const y0 = Math.min(...tables.map((t) => t.y)) - pad
  const y1 = Math.max(...tables.map((t) => t.y)) + pad
  const corners = [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)]
  const vx = Math.min(...corners.map((p) => p[0])) - 8
  const vy = Math.min(...corners.map((p) => p[1])) - H - 60
  const vw = Math.max(...corners.map((p) => p[0])) + 8 - vx
  const vh = Math.max(...corners.map((p) => p[1])) + 24 - vy
  const scale = w / vw
  const order = [...tables].sort((a, b) => a.x + a.y - (b.x + b.y))
  const ground = c['surface-2']

  const piece = (t: DiningTable): ReactNode => {
    const st = t.state
    const col = toneOf(stateToken[st] ?? 'status-free')
    const free = st === 'free'
    const top = free ? c.surface : mix(col, c.surface, 0.42)
    const side = free ? c['surface-3'] : mix(col, '#000000', 0.62)
    const front = free ? mix(c['surface-3'], '#000000', 0.9) : mix(col, '#000000', 0.78)
    const stroke = selected === t.id ? c.ink : undefined
    const { w: tw, d: td } = dims(t)
    const seats = Array.from({ length: t.seats }, (_, i) => {
      const a = (i / t.seats) * Math.PI * 2 + Math.PI / 4
      return { x: t.x + Math.cos(a) * (tw / 2 + 16), y: t.y + Math.sin(a) * (td / 2 + 16) }
    })
    const back = seats.filter((s) => s.x + s.y < t.x + t.y)
    const fore = seats.filter((s) => s.x + s.y >= t.x + t.y)
    const seatTop = free ? c['line-strong'] : mix(col, c.surface, 0.7)
    const seatSide = free ? mix(c['line-strong'], '#000000', 0.8) : mix(col, '#000000', 0.5)
    const chair = (s: { x: number; y: number }, i: number) => <Drum key={i} x={s.x} y={s.y} r={SEAT} h={8} top={seatTop} side={seatSide} />
    const [lx, ly] = P(t.x, t.y, H)
    return (
      <G key={t.id} opacity={st === 'reserved' ? 0.6 : 1}>
        <Ellipse cx={P(t.x, t.y)[0]} cy={P(t.x, t.y)[1] + 6} rx={(Math.max(tw, td) / 2 + 22) * K * Math.SQRT2} ry={(Math.max(tw, td) / 2 + 22) * 0.5 * Math.SQRT2} fill="#000000" opacity={0.06} />
        {back.map(chair)}
        {t.shape === 'round' ? <Drum x={t.x} y={t.y} r={tw / 2} h={H} top={top} side={side} stroke={stroke} /> : <Box x={t.x} y={t.y} w={tw} d={td} h={H} top={top} side={side} front={front} stroke={stroke} />}
        {fore.map(chair)}
        <SvgText x={lx} y={ly + 7} fontFamily={fonts.medium} fontSize={22} fill={free ? col : c.ink} textAnchor="middle">{t.label}</SvgText>
      </G>
    )
  }

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ alignSelf: 'stretch' }}>
      {w > 0 ? (
        <View style={{ width: w, height: vh * scale }}>
          <Svg width={w} height={vh * scale} viewBox={`${vx} ${vy} ${vw} ${vh}`}>
            <Polygon points={pts(corners)} fill={ground} stroke={c.line} strokeWidth={2} strokeLinejoin="round" />
            <Polygon points={pts([P(x1, y0), P(x1, y1), P(x1, y1, -10), P(x1, y0, -10)])} fill={mix(ground, '#000000', 0.88)} />
            <Polygon points={pts([P(x0, y1), P(x1, y1), P(x1, y1, -10), P(x0, y1, -10)])} fill={mix(ground, '#000000', 0.94)} />
            {order.map(piece)}
          </Svg>
          {order.map((t) => {
            const [px, py] = P(t.x, t.y, H / 2)
            const size = 84 * Math.max(scale, 0.6)
            const [hx, hy] = P(t.x, t.y, H + 28)
            const note = badge?.(t)
            const Glyph = statusIcon(stateWord[t.state] ?? t.state)
            const Ping = note && /water/i.test(note) ? GlassWater : note && /bill/i.test(note) ? Receipt : BellRing
            const head = { position: 'absolute' as const, left: (hx - vx) * scale, top: (hy - vy) * scale, transform: [{ translateX: '-50%' as const }, { translateY: '-50%' as const }] }
            return (
              <View key={t.id} pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
                {note ? (
                  <View pointerEvents="none" accessibilityLabel={`Table ${t.label} asks for ${note}`} style={[head, { flexDirection: 'row', alignItems: 'center', gap: 6, height: 30, paddingLeft: 4, paddingRight: 11, borderRadius: 15, backgroundColor: c.ink, boxShadow: c['shadow-2'] }]}>
                    <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: c['pop-sky'], alignItems: 'center', justifyContent: 'center' }}>
                      <Ping size={13} color={c['on-pop']} strokeWidth={2.4} />
                    </View>
                    <T v="caption" color={c.canvas} style={{ fontFamily: fonts.medium, fontSize: 12, lineHeight: 14 }}>Table {t.label}</T>
                  </View>
                ) : Glyph && t.state !== 'free' ? (
                  <View pointerEvents="none" style={[head, { borderRadius: 14, borderWidth: 2, borderColor: c.canvas }]}>
                    <IconDisc icon={Glyph} token={stateToken[t.state] ?? 'status-free'} size={24} solid />
                  </View>
                ) : null}
              <Press
                onPress={() => onPick(t.id)}
                scale={0.96}
                accessibilityLabel={`Table ${t.label}, ${stateWord[t.state] ?? t.state}. ${label(t)}`}
                accessibilityState={{ selected: selected === t.id }}
                style={{ position: 'absolute', left: (px - vx) * scale - size / 2, top: (py - vy) * scale - size / 2, width: size, height: size }}
              />
              </View>
            )
          })}
        </View>
      ) : null}
    </View>
  )
}
