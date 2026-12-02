import { useEffect, type ReactNode } from 'react'
import { type StyleProp, type ViewStyle } from 'react-native'
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated'

export const easeOut = Easing.bezier(0.23, 1, 0.32, 1)
export const easeIo = Easing.bezier(0.77, 0, 0.175, 1)

export function Float({ children, amp = 8, turn = 4, period = 4200, delay = 0, style }: { children: ReactNode; amp?: number; turn?: number; period?: number; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion()
  const t = useSharedValue(0)
  useEffect(() => {
    if (!reduced) t.set(withDelay(delay, withRepeat(withTiming(1, { duration: period, easing: easeIo }), -1, true)))
  }, [reduced, t, period, delay])
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(t.value, [0, 1], [-amp, amp]) }, { rotate: `${interpolate(t.value, [0, 1], [-turn, turn])}deg` }] }))
  return <Animated.View style={[a, style]}>{children}</Animated.View>
}

export function useEnter(delay = 0) {
  const reduced = useReducedMotion()
  const t = useSharedValue(reduced ? 1 : 0)
  useEffect(() => {
    if (!reduced) t.set(withDelay(delay, withTiming(1, { duration: 560, easing: easeOut })))
  }, [reduced, t, delay])
  return useAnimatedStyle(() => ({ opacity: t.value, transform: [{ translateY: interpolate(t.value, [0, 1], [24, 0]) }] }))
}

export function useShake() {
  const x = useSharedValue(0)
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }))
  const shake = () => {
    x.set(withSequence(withTiming(-10, { duration: 50 }), withTiming(9, { duration: 60 }), withTiming(-7, { duration: 60 }), withTiming(5, { duration: 60 }), withTiming(-3, { duration: 50 }), withTiming(0, { duration: 50 })))
  }
  return [style, shake] as const
}
