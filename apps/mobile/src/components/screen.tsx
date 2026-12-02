import { useEffect, useRef, type ReactNode } from 'react'
import { RefreshControl, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler'
import { router, useScrollToTop } from 'expo-router'
import { ChevronLeft, ChevronRight } from '@/components/icons'
import { radius, space } from '@resto/tokens'
import { useTheme } from '@/theme'
import { useKeyboardScroll, useLayout } from '@/lib/hooks'
import { T } from './text'
import { Press } from './controls'

export function Screen({ title, sub, actions, children, scroll = true, back, eyebrow, refreshing, onRefresh, footer, padTop = true, onBack, fab, swipe }: { onBack?: () => void; fab?: ReactNode; swipe?: { prev?: () => void; next?: () => void }; title?: string; sub?: string; actions?: ReactNode; children: ReactNode; scroll?: boolean; back?: boolean | string; eyebrow?: string; refreshing?: boolean; onRefresh?: () => void; footer?: ReactNode; padTop?: boolean }) {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const { gutter, narrow } = useLayout()
  const { kb, ref, onScroll } = useKeyboardScroll()
  useScrollToTop(ref)
  const swipeRef = useRef(swipe)
  useEffect(() => {
    swipeRef.current = swipe
  })
  const pan = usePanGesture({
    enabled: !!swipe,
    runOnJS: true,
    activeOffsetX: [-36, 36],
    failOffsetY: [-14, 14],
    onDeactivate: (e) => {
      if (e.translationX < -64 || e.velocityX < -600) swipeRef.current?.next?.()
      else if (e.translationX > 64 || e.velocityX > 600) swipeRef.current?.prev?.()
    },
  })
  const goBack = () => (onBack ? onBack() : router.canGoBack() ? router.back() : router.replace('/'))
  const label = typeof back === 'string' ? `Back to ${back}` : 'Back'
  const titleEl = title ? <T v={narrow ? 'headlineS' : 'headline'} accessibilityRole="header" numberOfLines={2} style={{ flex: 1 }}>{title}</T> : <View style={{ flex: 1 }} />
  const head = (title || back || actions) && (
    <View style={{ gap: 6, marginBottom: 4 }}>
      {back ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 44 }}>
          <Press onPress={goBack} accessibilityLabel={label} hitSlop={8} style={{ width: 40, height: 40, marginLeft: -4, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: c['surface-2'] }}>
            <ChevronLeft size={22} color={c.ink} />
          </Press>
          {actions ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{actions}</View> : null}
        </View>
      ) : null}
      {eyebrow ? <T v="label" c="ink-muted">{eyebrow}</T> : null}
      {back ? (
        title ? titleEl : null
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
          {titleEl}
          {actions ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{actions}</View> : null}
        </View>
      )}
      {sub ? <T v="bodyS" c="ink-muted">{sub}</T> : null}
    </View>
  )
  const pad: StyleProp<ViewStyle> = { paddingHorizontal: gutter, paddingTop: padTop ? insets.top + space[2] : space[4], paddingBottom: footer ? space[4] : insets.bottom + 96 + kb, gap: space[8] }
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas, paddingBottom: footer ? kb : 0 }}>
      <GestureDetector gesture={pan}>
        <View style={{ flex: 1 }}>
      {scroll ? (
        <ScrollView ref={ref} onScroll={onScroll} scrollEventThrottle={32} contentContainerStyle={pad} keyboardShouldPersistTaps="handled" refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={c['ink-muted']} /> : undefined}>
          {head}
          {children}
        </ScrollView>
      ) : (
        <View style={[pad, { flex: 1 }]}>
          {head}
          {children}
        </View>
      )}
        </View>
      </GestureDetector>
      {footer ? <View style={{ paddingHorizontal: gutter, paddingTop: 12, paddingBottom: kb ? 12 : insets.bottom + 12, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.canvas }}>{footer}</View> : null}
      {fab && !kb ? fab : null}
    </View>
  )
}

export function Section({ title, action, children, style }: { title?: string; action?: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ gap: 16 }, style]}>
      {(title || action) && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          {title ? <T v="label" c="ink-muted" accessibilityRole="header">{title}</T> : <View />}
          {action}
        </View>
      )}
      {children}
    </View>
  )
}

export function Row({ title, sub, meta, left, right, onPress, chevron = !!onPress, accessibilityLabel, minHeight = 60, last }: { title: ReactNode; sub?: ReactNode; meta?: ReactNode; left?: ReactNode; right?: ReactNode; onPress?: () => void; chevron?: boolean; accessibilityLabel?: string; minHeight?: number; last?: boolean }) {
  const { c } = useTheme()
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight, paddingVertical: 14, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.line }}>
      {left}
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        {typeof title === 'string' ? <T v="bodySM" numberOfLines={2}>{title}</T> : title}
        {sub ? typeof sub === 'string' ? <T v="caption" c="ink-muted" numberOfLines={2}>{sub}</T> : sub : null}
        {meta}
      </View>
      {right}
      {chevron ? <ChevronRight size={18} color={c['ink-faint']} /> : null}
    </View>
  )
  return onPress ? (
    <Press onPress={onPress} scale={0.99} accessibilityLabel={accessibilityLabel}>
      {body}
    </Press>
  ) : (
    body
  )
}

export function ListCard({ children }: { children: ReactNode }) {
  const { c } = useTheme()
  const { cardPadding } = useLayout()
  return <View style={{ backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, borderColor: c.line, paddingHorizontal: cardPadding, paddingVertical: 4 }}>{children}</View>
}

export function Grid({ children, min = 150, gap = 12 }: { children: ReactNode; min?: number; gap?: number }) {
  const { width, gutter } = useLayout()
  const cols = Math.max(1, Math.floor((width - gutter * 2 + gap) / (min + gap)))
  const items = Array.isArray(children) ? children.flat().filter(Boolean) : [children]
  const w = (width - gutter * 2 - gap * (cols - 1)) / cols
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
      {items.map((ch, i) => <View key={i} style={{ width: w }}>{ch}</View>)}
    </View>
  )
}

