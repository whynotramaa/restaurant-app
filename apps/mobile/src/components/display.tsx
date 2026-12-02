import { Logo } from './brand'
import { memo, useEffect, useMemo, useState, type ReactNode, createElement } from 'react'
import { Image, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, Easing, cancelAnimation } from 'react-native-reanimated'
import Svg, { Circle, Defs, LinearGradient, Polygon, Rect, Stop, SvgXml } from 'react-native-svg'
import {
  ArrowDown, ArrowUp, Armchair, CalendarClock, Users, Receipt, Wallet, BrushCleaning, Inbox, CalendarCheck, DoorOpen, Ban, UserX, Hourglass, BellRing, CircleDot, Lock, Flag, MessageSquareWarning, MessageSquareReply, BadgeCheck, CircleX, CircleDashed, TriangleAlert, CircleCheck, Mail, ShieldOff, TimerOff, PenLine, Send, PackageCheck, ListChecks, CheckCheck, Flame, ChefHat, CirclePause, HandPlatter, Info, CircleAlert, GlassWater, type LucideIcon,
} from '@/components/icons'
import { ART, initials, stateToken, stateWord, tagFor, type Art as ArtName, type DiningTable } from '@resto/core'
import { duration, ease, radius, space, type ColorToken, fonts } from '@resto/tokens'
import { useTheme } from '@/theme'
import { T } from './text'
import { Press } from './controls'
import { alpha, mix, useLayout } from '@/lib/hooks'
import { FOOD } from '@/lib/food'

const ICONS: [string, LucideIcon][] = [
  ['free', Armchair], ['reserved', CalendarClock], ['held', CirclePause], ['seated', Users], ['ordered', Flame], ['served', HandPlatter], ['bill', Receipt],
  ['part', CircleDashed], ['paid', Wallet], ['cleaning', BrushCleaning], ['wiping', BrushCleaning], ['wants bill', Receipt], ['requested', Inbox], ['confirmed', CalendarCheck], ['arrived', DoorOpen], ['opened', DoorOpen],
  ['cancelled', Ban], ['no-show', UserX], ['waiting', Hourglass], ['told', BellRing], ['open', CircleDot], ['closed', Lock], ['flagged', Flag],
  ['needs', MessageSquareWarning], ['answered', MessageSquareReply], ['approved', BadgeCheck], ['rejected', CircleX], ['overdue', TriangleAlert],
  ['active', CircleCheck], ['invited', Mail], ['revoked', ShieldOff], ['expired', TimerOff], ['draft', PenLine], ['sent', Send], ['received', PackageCheck],
  ['to check', ListChecks], ['cleared', CheckCheck], ['fire', Flame], ['cooking', ChefHat], ['ready', BellRing], ['voided', Ban],
]

export function statusIcon(label: string) {
  const t = label.trim().toLowerCase()
  return ICONS.find(([k]) => t.startsWith(k))?.[1] ?? (/\bdays?$/.test(t) ? Hourglass : undefined)
}

export function useTone() {
  const { c } = useTheme()
  return (token: string) => ((c as Record<string, unknown>)[token] as string | undefined) ?? c['ink-muted']
}

function Breathe({ color, on }: { color: string; on?: boolean }) {
  const reduced = useReducedMotion()
  const o = useSharedValue(1)
  useEffect(() => {
    if (on && !reduced) o.value = withRepeat(withTiming(0.35, { duration: duration.story, easing: Easing.bezier(...ease.io) }), -1, true)
    else {
      cancelAnimation(o)
      o.value = 1
    }
  }, [on, reduced, o])
  const a = useAnimatedStyle(() => ({ opacity: o.value }))
  return <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }, a]} />
}

function Throb({ on, children }: { on?: boolean; children: ReactNode }) {
  const reduced = useReducedMotion()
  const k = useSharedValue(1)
  useEffect(() => {
    if (on && !reduced) k.value = withRepeat(withTiming(1.18, { duration: 900, easing: Easing.bezier(...ease.io) }), -1, true)
    else {
      cancelAnimation(k)
      k.value = 1
    }
  }, [on, reduced, k])
  const a = useAnimatedStyle(() => ({ transform: [{ scale: k.value }] }))
  return <Animated.View style={a}>{children}</Animated.View>
}

function Clip({ w, h, cut, fill, stroke }: { w: number; h: number; cut: number; fill: string; stroke?: string }) {
  if (!w) return null
  return (
    <Svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Polygon points={`${cut},0.5 ${w - 0.5},0.5 ${w - 0.5},${h - cut} ${w - cut},${h - 0.5} 0.5,${h - 0.5} 0.5,${cut}`} fill={fill} fillOpacity={stroke ? 1 : 0.22} stroke={stroke} strokeWidth={stroke ? 1 : 0} />
    </Svg>
  )
}

export function Status({ token, color, live, children, size = 'md', icon }: { token?: ColorToken | string; color?: string; live?: boolean; children: string; size?: 'md' | 'sm'; icon?: LucideIcon | null }) {
  const { c } = useTheme()
  const toneOf = useTone()
  const col = color ?? toneOf(token ?? 'ink-muted')
  const Icon = icon === null ? null : icon ?? statusIcon(children)
  const fg = mix(col, c.ink, 0.62)
  const sm = size === 'sm'
  const h = sm ? 26 : 30
  const [w, setW] = useState(0)
  return (
    <View accessible accessibilityLabel={children} onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: h, paddingLeft: icon === null ? (sm ? 11 : 14) : sm ? 9 : 11, paddingRight: sm ? 11 : 14, alignSelf: 'flex-start' }}>
      <Clip w={w} h={h} cut={sm ? 5 : 6} fill={col} />
      {Icon ? <Throb on={live}>{createElement(Icon, { size: sm ? 12 : 14, color: fg, strokeWidth: 2 })}</Throb> : icon === null ? null : <Breathe color={col} on={live} />}
      <T v="caption" color={c.ink} style={{ fontFamily: fonts.medium, fontSize: sm ? 12 : 13, lineHeight: 16 }} numberOfLines={1}>
        {children}
      </T>
    </View>
  )
}

export function IconDisc({ icon, token = 'pop-sky', size = 40, solid }: { icon: LucideIcon; token?: string; size?: number; solid?: boolean }) {
  const { c } = useTheme()
  const col = useTone()(token)
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: solid ? col : alpha(col, 0.2), alignItems: 'center', justifyContent: 'center' }}>
      {createElement(icon, { size: Math.round(size * 0.48), color: solid ? c['on-pop'] : mix(col, c.ink, 0.62), strokeWidth: 2 })}
    </View>
  )
}

export function TableStatus({ state, live }: { state: string; live?: boolean }) {
  return (
    <Status token={stateToken[state]} live={live ?? ['seated', 'ordered', 'bill_requested'].includes(state)}>
      {stateWord[state] ?? state}
    </Status>
  )
}

const grainImg = require('../../assets/images/grain.png')

export function Glow({ col, w, h }: { col: string; w: number; h: number }) {
  if (!w) return null
  return (
    <Svg width={w} height={h} style={{ position: 'absolute', top: 0, left: 0 }} pointerEvents="none">
      <Circle cx={w} cy={0} r={Math.min(w, 260) * 0.5} fill={col} fillOpacity={0.16} />
      <Circle cx={w} cy={0} r={Math.min(w, 260) * 0.5 + 22} fill="none" stroke={col} strokeOpacity={0.14} strokeWidth={2} />
    </Svg>
  )
}

export function Card({ title, sub, action, children, style, padded = true, onPress, icon, tone }: { title?: string; sub?: string; action?: ReactNode; children?: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean; onPress?: () => void; icon?: LucideIcon; tone?: string }) {
  const { c, name } = useTheme()
  const [box, setBox] = useState({ w: 0, h: 0 })
  const col = tone ? ((c as Record<string, unknown>)[tone] as string) : undefined
  const body = (
    <>
      {col ? <Glow col={col} w={box.w} h={box.h} /> : null}
      {col ? <Image source={grainImg} resizeMode="repeat" pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: name === 'evening' ? 0.45 : 0.3, mixBlendMode: 'overlay' }} /> : null}
      {(title || action) && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: padded ? 0 : space[6], paddingTop: padded ? 0 : space[6] }}>
          {icon && tone ? <IconDisc icon={icon} token={tone} size={40} /> : null}
          <View style={{ flex: 1, gap: 2 }}>
            {title && <T v="cardTitle" accessibilityRole="header">{title}</T>}
            {sub && <T v="bodyS" c="ink-muted">{sub}</T>}
          </View>
          {action}
        </View>
      )}
      {children}
    </>
  )
  const s: StyleProp<ViewStyle> = [{ backgroundColor: col ? mix(col, c.surface, name === 'evening' ? 0.07 : 0.1) : c.surface, borderRadius: radius.md, borderCurve: 'continuous', borderWidth: 1, borderColor: col ? mix(col, c.line, 0.22) : c.line, padding: padded ? space[6] : 0, gap: 16, overflow: 'hidden' }, style]
  const onLayout = col ? (e: { nativeEvent: { layout: { width: number; height: number } } }) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }) : undefined
  return onPress ? <Press onPress={onPress} onLayout={onLayout} style={s}>{body}</Press> : <View onLayout={onLayout} style={s}>{body}</View>
}

export function Delta({ value, vs }: { value: number; vs?: string }) {
  const { c } = useTheme()
  const down = value < 0
  const col = down ? c.danger : c.success
  const Icon = down ? ArrowDown : ArrowUp
  return (
    <View accessible accessibilityLabel={`${Math.abs(value).toFixed(1)}% ${down ? 'down' : 'up'}${vs ? ` ${vs}` : ''}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: col, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={11} color={c.surface} strokeWidth={3} />
      </View>
      <T v="statLabel" tabular color={col}>
        {Math.abs(value).toFixed(1)}%{vs ? <T v="statLabel" c="ink-muted">{` ${vs}`}</T> : null}
      </T>
    </View>
  )
}

export function Stat({ label, value, delta, vs, foot, icon, glyph, hue, style, tone }: { label: string; value: string; delta?: number; vs?: string; foot?: ReactNode; icon?: ReactNode; glyph?: LucideIcon; hue?: string; style?: StyleProp<ViewStyle>; tone?: ColorToken }) {
  return (
    <Card tone={hue} style={[{ gap: 10, flex: 1, minWidth: 150 }, style]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        {glyph && hue ? <IconDisc icon={glyph} token={hue} size={34} /> : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>{icon}</View>}
        {delta !== undefined && <Delta value={delta} />}
      </View>
      <T v="statLabel" c="ink-muted" numberOfLines={1}>{label}</T>
      <T v="statValue" c={tone ?? 'ink'} numberOfLines={1} adjustsFontSizeToFit style={{ marginTop: -6 }}>{value}</T>
      {foot ? typeof foot === 'string' ? <T v="caption" c="ink-muted">{foot}</T> : foot : null}
      {vs ? <T v="caption" c="ink-muted">{vs}</T> : null}
    </Card>
  )
}

const artXml = (name: string, stroke: string, fills: boolean, fillOpacity: number) => {
  const body = (ART[name] ?? '')
    .replace(/class="f" style="--k:(#[0-9a-fA-F]{3,8})"/g, fills ? `fill="$1" stroke="none" opacity="${fillOpacity}"` : 'display="none"')
    .replace(/ class="[^"]*"/g, '')
  return `<svg viewBox="0 0 64 64" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`
}

export function Art({ name, size = 72, color, fills = true }: { name: ArtName | string; size?: number; color?: string; fills?: boolean }) {
  const { c, name: theme } = useTheme()
  const xml = useMemo(() => artXml(name, color ?? c.ink, fills, theme === 'daylight' ? 0.92 : 0.78), [name, color, c.ink, fills, theme])
  return <SvgXml xml={xml} width={size} height={size} accessibilityElementsHidden importantForAccessibility="no" />
}

const ART_FOOD: Record<string, string> = { momo: 'chicken-steam-momo', chiya: 'masala-chiya', thali: 'thakali-khana-set-veg', lassi: 'sweet-lassi', sekuwa: 'chicken-sekuwa', sel: 'sel-roti-with-aloo', thukpa: 'chicken-thukpa', plate: 'samay-baji' }
const foodSlug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export const Food = memo(function Food({ name, art, size }: { name?: string; art?: string; size: number }) {
  const src = (name && FOOD[foodSlug(name)]) || (art && FOOD[ART_FOOD[art] ?? ''])
  if (!src) return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}><Art name={art ?? 'plate'} size={size * 0.62} /></View>
  return <Image source={src} style={{ width: size, height: size }} accessibilityIgnoresInvertColors />
})

export function Empty({ art, icon, title, body, action }: { art?: ArtName; icon?: (p: { color: string; size: number }) => ReactNode; title: string; body?: string; action?: ReactNode }) {
  const { c } = useTheme()
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 48, paddingHorizontal: 24 }}>
      {art ? (
        <Art name={art} color={c['ink-muted']} />
      ) : icon ? (
        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c['surface-2'], borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>{icon({ color: c['ink-muted'], size: 22 })}</View>
      ) : null}
      <T v="cardTitle" align="center">{title}</T>
      {body && <T v="bodyS" c="ink-muted" align="center" style={{ maxWidth: 360 }}>{body}</T>}
      {action ? <View style={{ marginTop: 8 }}>{action}</View> : null}
    </View>
  )
}

export function Pill({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  const { c } = useTheme()
  const [w, setW] = useState(0)
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 30, paddingLeft: icon ? 11 : 14, paddingRight: 14, alignSelf: 'flex-start' }}>
      <Clip w={w} h={30} cut={6} fill={c['surface-2']} stroke={c.line} />
      {icon}
      <T v="caption" c="ink-muted" tabular style={{ fontSize: 13, lineHeight: 16 }} numberOfLines={1}>{children}</T>
    </View>
  )
}

export function Tag({ label, token = 'accent' }: { label: string; token?: string; min?: number }) {
  return <Status token={token === 'surface-3' ? 'ink-muted' : token} icon={null}>{label}</Status>
}

export function ActionTag({ action }: { action: string }) {
  const [label, token] = tagFor(action)
  return <Tag label={label} token={token} min={88} />
}

export function Avatar({ name, size = 34 }: { name: string; size?: number }) {
  const { c } = useTheme()
  return (
    <View accessibilityElementsHidden importantForAccessibility="no" style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', inset: 0, backgroundColor: c['pop-butter'] }} />
      <T v="caption" color={c['on-pop']} style={{ fontFamily: fonts.medium, fontSize: size < 30 ? 10 : 12, lineHeight: 14, letterSpacing: 0.24 }}>{initials(name)}</T>
    </View>
  )
}

export function Diet({ veg }: { veg: boolean }) {
  const { c } = useTheme()
  const col = veg ? c.success : c.danger
  return (
    <View accessible accessibilityLabel={veg ? 'Vegetarian' : 'Non-vegetarian'} style={{ width: 16, height: 16, borderWidth: 1.5, borderColor: col, borderRadius: 4, alignItems: 'center', justifyContent: 'center' }}>
      {veg ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: col }} /> : <View style={{ width: 0, height: 0, borderLeftWidth: 4, borderRightWidth: 4, borderBottomWidth: 7, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: col }} />}
    </View>
  )
}

export function Spice({ level }: { level: number }) {
  const { c } = useTheme()
  return (
    <View accessible accessibilityLabel={`Spice ${level} of 3`} style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3].map((i) => <View key={i} style={{ width: 5, height: 10, borderRadius: 3, backgroundColor: i <= level ? c['pop-rose'] : c['line-strong'] }} />)}
    </View>
  )
}

export function Skeleton({ h = 16, w = '100%', r = 10 }: { h?: number; w?: number | `${number}%`; r?: number }) {
  const { c } = useTheme()
  const reduced = useReducedMotion()
  const [shown, setShown] = useState(false)
  const [bw, setBw] = useState(0)
  const x = useSharedValue(-1)
  useEffect(() => {
    const t = setTimeout(() => setShown(true), 300)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    if (shown && !reduced) x.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.bezier(...ease.io) }), -1, false)
  }, [shown, reduced, x])
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * bw }] }))
  if (!shown) return <View style={{ height: h, width: w }} />
  return (
    <View onLayout={(e) => setBw(e.nativeEvent.layout.width)} style={{ height: h, width: w, borderRadius: r, backgroundColor: c['surface-2'], overflow: 'hidden' }}>
      {bw && !reduced ? (
        <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, width: bw }, a]}>
          <Svg width={bw} height={h}>
            <Defs>
              <LinearGradient id="sw" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0.2" stopColor={c.ink} stopOpacity={0} />
                <Stop offset="0.5" stopColor={c.ink} stopOpacity={0.07} />
                <Stop offset="0.8" stopColor={c.ink} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect width={bw} height={h} fill="url(#sw)" />
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  )
}

export function Banner({ tone = 'info', title, body, action }: { tone?: 'info' | 'danger' | 'accent'; title?: string; body: string; action?: ReactNode }) {
  const { c } = useTheme()
  const bg = tone === 'danger' ? c['danger-soft'] : tone === 'accent' ? c['accent-soft'] : c['surface-2']
  const fg = tone === 'danger' ? c.danger : tone === 'accent' ? c['accent-ink'] : c.ink
  const Icon = tone === 'danger' ? CircleAlert : Info
  return (
    <View accessibilityRole={tone === 'danger' ? 'alert' : undefined} style={{ flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 18, borderRadius: radius.sm, backgroundColor: bg }}>
      <Icon size={20} color={fg} />
      <View style={{ flex: 1, gap: 2 }}>
        {title && <T v="bodySM" style={{ fontSize: 15, lineHeight: 22 }}>{title}</T>}
        <T v="bodyS" c="ink" style={{ fontSize: 15, lineHeight: 22 }}>{body}</T>
      </View>
      {action}
    </View>
  )
}

const grain = require('../../assets/images/grain.png')

export function Grain() {
  const { c } = useTheme()
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: c['grain-opacity'], mixBlendMode: 'overlay' }}>
      <Image source={grain} resizeMode="repeat" style={{ width: '100%', height: '100%' }} />
    </View>
  )
}

const PLACES: [string, number, number, number][] = [
  ['momo', 16, 20, -8], ['chiya', 176, 8, 6], ['thukpa', 96, 112, 4], ['sel', 240, 132, -10], ['lassi', 20, 196, 10], ['sekuwa', 160, 236, -6], ['thali', 248, 268, 8], ['plate', 72, 300, -4],
]

export function Pattern() {
  const { c } = useTheme()
  const { width, height } = useLayout()
  const xml = useMemo(() => {
    const tile = PLACES.map(([n, x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r} 32 32)">${(ART[n] ?? '').replace(/<[^>]*class="f"[^>]*\/>/g, '').replace(/ class="[^"]*"/g, '')}</g>`).join('')
    const cols = Math.ceil(width / 320) + 1
    const rows = Math.ceil(height / 360) + 1
    let tiles = ''
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) tiles += `<g transform="translate(${i * 320} ${j * 360})">${tile}</g>`
    return `<svg width="${cols * 320}" height="${rows * 360}" fill="none" stroke="${c.ink}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${tiles}</svg>`
  }, [c.ink, width, height])
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: c['pattern-opacity'], overflow: 'hidden' }}>
      <SvgXml xml={xml} />
    </View>
  )
}

export function BrandMark({ size = 32 }: { name?: string; size?: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no">
      <Logo size={size * 1.2} />
    </View>
  )
}

export function Perforation({ hole, line, size = 22 }: { hole: string; line: string; size?: number }) {
  return (
    <View style={{ height: size, justifyContent: 'center' }}>
      <View style={{ position: 'absolute', left: -size / 2, width: size, height: size, borderRadius: size / 2, backgroundColor: hole }} />
      <View style={{ position: 'absolute', right: -size / 2, width: size, height: size, borderRadius: size / 2, backgroundColor: hole }} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: size * 0.8, overflow: 'hidden' }}>
        {Array.from({ length: 14 }, (_, i) => <View key={i} style={{ width: 5, height: 2, borderRadius: 1, backgroundColor: line }} />)}
      </View>
    </View>
  )
}

const LIVE_STATES = ['seated', 'ordered', 'served', 'bill_requested']

export function TableTile({ table, onPress, selected, timer, foot, requestLabel, hidePrices }: { table: DiningTable; onPress?: () => void; selected?: boolean; timer?: string; foot?: ReactNode; requestLabel?: string; hidePrices?: boolean }) {
  const { c } = useTheme()
  const toneOf = useTone()
  const st = table.state
  const col = toneOf(stateToken[st] ?? 'status-free')
  const reserved = st === 'reserved'
  const free = st === 'free'
  const bill = st === 'bill_requested'
  void hidePrices
  return (
    <Press
      onPress={onPress}
      scale={0.97}
      accessibilityLabel={`Table ${table.label}, ${stateWord[st] ?? st}${table.guests ? `, ${table.guests} guests` : ''}${requestLabel ? `, ${requestLabel}` : ''}`}
      accessibilityState={{ selected: !!selected }}
      style={{
        height: 150,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        backgroundColor: reserved ? 'transparent' : c.surface,
        borderWidth: selected ? 2 : bill || reserved ? 1.5 : 1,
        borderColor: selected ? c.ink : bill ? col : reserved ? c['line-strong'] : c.line,
        borderStyle: reserved ? 'dashed' : 'solid',
        overflow: 'hidden',
      }}
    >
      <View style={{ flex: 1, paddingHorizontal: 16, paddingTop: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <View>
          <T v="label" c="ink-faint" style={{ fontSize: 10, lineHeight: 12 }}>Table</T>
          <T v="tableNum" color={free ? col : c.ink} numberOfLines={1}>{table.label}</T>
        </View>
        {requestLabel ? (
          <View accessibilityLabel={requestLabel} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c['pop-sky'], alignItems: 'center', justifyContent: 'center' }}>
            {createElement(/water/i.test(requestLabel) ? GlassWater : /bill/i.test(requestLabel) ? Receipt : BellRing, { size: 16, color: c['on-pop'], strokeWidth: 2.2 })}
          </View>
        ) : (
          <Status token={stateToken[st] ?? 'status-free'} size="sm" live={LIVE_STATES.includes(st)}>{stateWord[st] ?? st}</Status>
        )}
      </View>
      <Perforation hole={c.canvas} line={reserved ? c['line-strong'] : mix(col, c.line, 0.45)} size={16} />
      <View style={{ height: 46, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, backgroundColor: reserved ? 'transparent' : mix(col, c.surface, free ? 0.06 : 0.14) }}>
        {foot ?? <T v="bodyS" c="ink-muted" tabular numberOfLines={1}>{reserved ? table.reservedFor ?? 'Held' : timer ?? `${table.seats} seats`}</T>}
        {table.server && !free && !reserved ? <Avatar name={table.server} size={26} /> : null}
      </View>
    </Press>
  )
}
