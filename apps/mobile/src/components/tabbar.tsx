import { useEffect, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated'
import type { BottomTabBarProps } from 'expo-router/tabs'
import { fonts, radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { alpha, useKeyboard } from '@/lib/hooks'

export type TabGlyph = (p: { size?: number; color?: string; strokeWidth?: number; fill?: string }) => ReactNode

const out = Easing.bezier(0.23, 1, 0.32, 1)

export function tabIcon(I: TabGlyph) {
  const TabIcon = ({ focused, color }: { focused: boolean; color: unknown }) => <I size={24} color={String(color)} strokeWidth={focused ? 2.1 : 1.7} fill={focused ? alpha(String(color), 0.2) : 'none'} />
  return TabIcon
}

function Badge({ value, urgent }: { value: number | string; urgent: boolean }) {
  const { c } = useTheme()
  const n = typeof value === 'number' && value > 99 ? '99+' : String(value)
  const bg = urgent ? c.danger : c.accent
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: -2, left: 34, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, backgroundColor: bg, borderWidth: 2, borderColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.Text style={{ fontFamily: fonts.medium, fontSize: 10, lineHeight: 12, color: urgent ? '#ffffff' : c['on-accent'], fontVariant: ['tabular-nums'] }}>{n}</Animated.Text>
    </View>
  )
}

function Item({ label, focused, icon, badge, urgent, onPress, onLongPress, a11y }: { label: string; focused: boolean; icon: ReactNode; badge?: number | string; urgent: boolean; onPress: () => void; onLongPress: () => void; a11y: string }) {
  const { c } = useTheme()
  const reduced = useReducedMotion()
  const on = useSharedValue(focused ? 1 : 0)
  const press = useSharedValue(1)
  useEffect(() => {
    on.set(reduced ? (focused ? 1 : 0) : withTiming(focused ? 1 : 0, { duration: 220, easing: out }))
  }, [focused, reduced, on])
  const pill = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ scaleX: 0.5 + on.value * 0.5 }] }))
  const ico = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }))
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => !reduced && press.set(withTiming(0.88, { duration: 100, easing: out }))}
      onPressOut={() => press.set(withTiming(1, { duration: 160, easing: out }))}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={a11y}
      style={{ flex: 1, alignItems: 'center', paddingTop: 10, paddingBottom: 6, gap: 4 }}
    >
      <View style={{ width: 64, height: 32, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[{ position: 'absolute', inset: 0, borderRadius: radius.pill, backgroundColor: c['accent-soft'] }, pill]} />
        <Animated.View style={ico}>{icon}</Animated.View>
        {badge !== undefined && badge !== 0 && badge !== '' ? <Badge value={badge} urgent={urgent} /> : null}
      </View>
      <Animated.Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, letterSpacing: 0.1, color: focused ? c.ink : c['ink-muted'] }}>
        {label}
      </Animated.Text>
    </Pressable>
  )
}

export function BottomBar({ state, descriptors, emitter, navigateToTab, insets, urgent = [] }: BottomTabBarProps & { urgent?: string[] }) {
  const { c } = useTheme()
  const kb = useKeyboard()
  if (kb) return null
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.line, paddingHorizontal: 8, paddingBottom: Math.max(insets.bottom, 8) }}>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key]!
        const focused = index === state.index
        const label = typeof options.title === 'string' ? options.title : route.name
        const color = focused ? c['accent-ink'] : c['ink-muted']
        const badge = options.tabBarBadge
        return (
          <Item
            key={route.key}
            label={label}
            focused={focused}
            badge={badge}
            urgent={urgent.includes(route.name)}
            icon={options.tabBarIcon?.({ focused, color, size: 24 })}
            a11y={options.tabBarAccessibilityLabel ?? (badge ? `${label}, ${badge} new` : label)}
            onPress={() => {
              const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true })
              if (!focused && !e.defaultPrevented) {
                navigateToTab(route.key)
              }
            }}
            onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
          />
        )
      })}
    </View>
  )
}
