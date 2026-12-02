import { useEffect, useRef, useState } from 'react'
import { Dimensions, Keyboard, Platform, TextInput, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native'
import * as Haptics from 'expo-haptics'
import { layout } from '@resto/tokens'

export function useTick(ms = 30_000) {
  const [, set] = useState(0)
  useEffect(() => {
    const t = setInterval(() => set((x) => x + 1), ms)
    return () => clearInterval(t)
  }, [ms])
}

export const haptic = {
  select: () => Haptics.selectionAsync().catch(() => {}),
  add: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
  level: (i: number) => Haptics.impactAsync([Haptics.ImpactFeedbackStyle.Soft, Haptics.ImpactFeedbackStyle.Light, Haptics.ImpactFeedbackStyle.Medium, Haptics.ImpactFeedbackStyle.Heavy][Math.max(0, Math.min(3, i))]!).catch(() => {}),
}

export function useLayout() {
  const { width, height } = useWindowDimensions()
  return {
    width,
    height,
    tablet: Math.min(width, height) >= layout.tabletFrom,
    landscape: width > height,
    narrow: width < layout.narrowUnder,
    gutter: width >= layout.wideFrom ? layout.gutterWide : 20,
    cardPadding: width >= layout.tabletFrom ? layout.cardPaddingTablet : layout.cardPadding,
  }
}

export const ageMmSs = (iso: string) => {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
export function mix(a: string, b: string, p: number) {
  const x = hex(a)
  const y = hex(b)
  return '#' + x.map((v, i) => Math.round(v * p + y[i]! * (1 - p)).toString(16).padStart(2, '0')).join('')
}
export const alpha = (h: string, a: number) => h.slice(0, 7) + Math.round(a * 255).toString(16).padStart(2, '0')

export function useChanged<T>(value: T) {
  const [prev, setPrev] = useState<T | undefined>(undefined)
  const changed = !Object.is(prev, value)
  if (changed) setPrev(value)
  return changed
}

export function useNow(ms = 30_000) {
  const [now, set] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => set(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

export function onColor(hex: string) {
  const n = parseInt(hex.slice(1, 7), 16)
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const x = v / 255
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)
  })
  const L = 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!
  return (L + 0.05) / 0.059 >= 1.05 / (L + 0.05) ? '#1b1a17' : '#ffffff'
}

export function useArm() {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(t)
  }, [armed])
  const press = (run: () => void) => {
    if (armed) {
      setArmed(false)
      run()
      return
    }
    setArmed(true)
  }
  return [armed, press] as const
}

export function useKeyboard() {
  const [h, setH] = useState(0)
  useEffect(() => {
    const ios = Platform.OS === 'ios'
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setH(e.endCoordinates.height))
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setH(0))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])
  return h
}

export function useKeyboardScroll() {
  const kb = useKeyboard()
  const ref = useRef<ScrollViewInstance>(null)
  const y = useRef(0)
  const reveal = () => {
    const input = TextInput.State.currentlyFocusedInput() as { measureInWindow?: (cb: (x: number, top: number, w: number, h: number) => void) => void } | null
    if (!input?.measureInWindow || !kb) return
    input.measureInWindow((_x, top, _w, hgt) => {
      const limit = Dimensions.get('window').height - kb - 24
      const over = top + hgt - limit
      if (over > 0) ref.current?.scrollTo({ y: y.current + over + 16, animated: true })
    })
  }
  useEffect(() => {
    if (!kb) return
    const t = setTimeout(reveal, Platform.OS === 'ios' ? 260 : 60)
    return () => clearTimeout(t)
  })
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    y.current = e.nativeEvent.contentOffset.y
  }
  return { kb, ref, onScroll, reveal }
}
