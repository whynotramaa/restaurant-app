import { useEffect, useState, type ReactNode } from 'react'
import { Modal, Pressable, ScrollView, View, type LayoutChangeEvent } from 'react-native'
import Animated, { Easing, FadeInDown, FadeOutDown, LinearTransition, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming, interpolate, Extrapolation } from 'react-native-reanimated'
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler'
import { scheduleOnRN } from 'react-native-worklets'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Check, ChevronRight, ChevronsRight, CircleAlert, Lock, X } from '@/components/icons'
import { duration, ease, radius, touch, size } from '@resto/tokens'
import { useTheme } from '@/theme'
import { T } from './text'
import { Button, Chip, Press } from './controls'
import { Field, Input } from './fields'
import { alpha, haptic, useKeyboardScroll } from '@/lib/hooks'
import { onMail } from '@resto/core'

type ToastItem = { id: number; msg: string; tone: 'success' | 'danger'; action?: string; onAction?: () => void }
const hosts: ((t: ToastItem) => void)[] = []
let seq = 0

const sheetSpring = { damping: 40, stiffness: 400, mass: 1 }

export function toast(msg: string, opts: { tone?: 'success' | 'danger'; action?: string; onAction?: () => void } = {}) {
  hosts[hosts.length - 1]?.({ id: ++seq, msg, tone: opts.tone ?? 'success', action: opts.action, onAction: opts.onAction })
}

onMail((msg, ok) => toast(msg, { tone: ok ? 'success' : 'danger' }))

export function ToastHost() {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const [items, setItems] = useState<ToastItem[]>([])
  const reduced = useReducedMotion()
  useEffect(() => {
    const live = new Map<number, ToastItem>()
    const push = (t: ToastItem) => {
      live.set(t.id, t)
      setItems((x) => [...x.slice(-2), t])
      setTimeout(() => {
        live.delete(t.id)
        setItems((x) => x.filter((y) => y.id !== t.id))
      }, t.action ? 6000 : duration.toast)
    }
    hosts.push(push)
    return () => {
      hosts.splice(hosts.indexOf(push), 1)
      const next = hosts[hosts.length - 1]
      if (next) live.forEach(next)
    }
  }, [])
  return (
    <View pointerEvents="box-none" accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 88, alignItems: 'center', gap: 8 }}>
      {items.map((t) => (
        <Animated.View key={t.id} entering={reduced ? undefined : FadeInDown.duration(180).easing(Easing.bezier(...ease.out))} exiting={reduced ? undefined : FadeOutDown.duration(duration.quick).easing(Easing.bezier(...ease.out))} layout={reduced ? undefined : LinearTransition.duration(180)} accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, maxWidth: 380, paddingVertical: 10, paddingLeft: 10, paddingRight: t.action ? 10 : 20, borderRadius: radius.pill, backgroundColor: alpha(c.ink, 0.94), boxShadow: c['shadow-2'] }}>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: t.tone === 'danger' ? c['age-late'] : c['pop-mint'], alignItems: 'center', justifyContent: 'center' }}>
            {t.tone === 'danger' ? <CircleAlert size={16} color={c['on-pop']} /> : <Check size={16} color={c['on-pop']} strokeWidth={2.4} />}
          </View>
          <T v="body" color={c.canvas} style={{ flexShrink: 1, fontSize: size.md, lineHeight: 20 }}>{t.msg}</T>
          {t.action && (
            <Pressable onPress={t.onAction} accessibilityRole="button" hitSlop={8} style={{ marginLeft: 'auto', paddingVertical: 9, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: alpha(c.canvas, 0.14) }}>
              <T v="bodySM" color={c.canvas}>{t.action}</T>
            </Pressable>
          )}
        </Animated.View>
      ))}
    </View>
  )
}

export function Sheet({ open, onClose, title, sub, children, footer, scroll = true }: { open: boolean; onClose: () => void; title?: string; sub?: string; children: ReactNode; footer?: ReactNode; scroll?: boolean }) {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const reduced = useReducedMotion()
  const { kb, ref: bodyRef, onScroll: onBodyScroll } = useKeyboardScroll()
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)
  const y = useSharedValue(800)
  const h = useSharedValue(600)
  useEffect(() => {
    if (open) {
      y.set(800)
      y.set(reduced ? 0 : withSpring(0, sheetSpring))
    } else if (mounted) {
      y.set(withTiming(h.get() + 40, { duration: reduced ? 1 : duration.quick, easing: Easing.bezier(...ease.out) }, (done) => {
        if (done) scheduleOnRN(setMounted, false)
      }))
    }
  }, [open, mounted, reduced, y, h])
  const pan = usePanGesture({
    onUpdate: (e) => {
      'worklet'
      y.set(e.translationY < 0 ? e.translationY * 0.15 : e.translationY)
    },
    onDeactivate: (e) => {
      'worklet'
      if (e.translationY > 120 || e.velocityY > 600) scheduleOnRN(onClose)
      else y.set(withSpring(0, sheetSpring))
    },
  })
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }))
  const scrim = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [0, h.value], [1, 0], Extrapolation.CLAMP) }))
  if (!mounted) return null
  const Body = scroll ? ScrollView : View
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: kb }}>
        <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: alpha('#000000', 0.45) }, scrim]}>
          <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View onLayout={(e: LayoutChangeEvent) => h.set(e.nativeEvent.layout.height)} accessibilityViewIsModal style={[{ maxHeight: '92%', backgroundColor: c.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, boxShadow: c['shadow-2'], paddingBottom: footer ? 0 : insets.bottom + 16 }, sheet]}>
          <GestureDetector gesture={pan}>
            <View style={{ paddingTop: 10, paddingBottom: 6, paddingHorizontal: 24 }}>
              <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: c['line-strong'], marginBottom: 14 }} />
              {(title || sub) && (
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                  <View style={{ flex: 1, gap: 4 }}>
                    {title && <T v="title" accessibilityRole="header">{title}</T>}
                    {sub && <T v="bodyS" c="ink-muted">{sub}</T>}
                  </View>
                  <Press onPress={onClose} accessibilityLabel="Close" hitSlop={8} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: c['surface-2'] }}>
                    <X size={20} color={c.ink} />
                  </Press>
                </View>
              )}
            </View>
          </GestureDetector>
          <Body {...(scroll ? { ref: bodyRef, onScroll: onBodyScroll, scrollEventThrottle: 32 } : {})} keyboardShouldPersistTaps="handled" contentContainerStyle={scroll ? { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24, gap: 20 } : undefined} style={scroll ? undefined : { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24, gap: 20 }}>
            {children}
          </Body>
          {footer && <View style={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: kb ? 12 : insets.bottom + 16, borderTopWidth: 1, borderTopColor: c.line, gap: 10 }}>{footer}</View>}
        </Animated.View>
      </View>
      {open ? <ToastHost /> : null}
      </GestureHandlerRootView>
    </Modal>
  )
}

export function ConfirmSheet({ open, onClose, title, body, confirm, danger, onConfirm, reasonLabel, reasons, note = 'This action is written to the audit log.', keepLabel = 'Keep it' }: { open: boolean; onClose: () => void; title: string; body: string; confirm: string; danger?: boolean; onConfirm: (reason: string) => void; reasonLabel?: string; reasons?: string[]; note?: string; keepLabel?: string }) {
  const [reason, setReason] = useState('')
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setReason('')
  }
  const needs = !!reasonLabel
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <T v="caption" c="ink-muted">{note}</T>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label={keepLabel} variant="ghost" onPress={onClose} />
            <View style={{ flex: 1 }}>
              <Button
                block
                label={confirm}
                variant={danger ? 'danger' : 'primary'}
                disabled={needs && !reason.trim()}
                onPress={() => {
                  onConfirm(reason.trim())
                  onClose()
                }}
              />
            </View>
          </View>
        </>
      }
    >
      <T v="bodyS" c="ink-muted">{body}</T>
      {reasons && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {reasons.map((r) => <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />)}
        </View>
      )}
      {needs && (
        <Field label={reasonLabel!}>
          <Input value={reason} onChangeText={setReason} autoFocus={!reasons} accessibilityLabel={reasonLabel} />
        </Field>
      )}
    </Sheet>
  )
}

export type Option<V extends string> = { value: V; label: string; sub?: string }

export function Select<V extends string>({ label, value, options, onChange, placeholder = 'Choose one' }: { label: string; value?: V; options: Option<V>[]; onChange: (v: V) => void; placeholder?: string }) {
  const { c } = useTheme()
  const [open, setOpen] = useState(false)
  const cur = options.find((o) => o.value === value)
  return (
    <>
      <Press onPress={() => setOpen(true)} scale={0.99} accessibilityLabel={`${label}: ${cur?.label ?? placeholder}`} style={{ minHeight: touch.admin, borderRadius: radius.sm, borderWidth: 1, borderColor: c['line-strong'], backgroundColor: c['surface-2'], paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T v="body" c={cur ? 'ink' : 'ink-faint'} style={{ flex: 1 }} numberOfLines={1}>{cur?.label ?? placeholder}</T>
        <ChevronRight size={18} color={c['ink-muted']} style={{ transform: [{ rotate: '90deg' }] }} />
      </Press>
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        <View style={{ gap: 4 }}>
          {options.map((o) => {
            const on = o.value === value
            return (
              <Press key={o.value} scale={0.99} accessibilityState={{ selected: on }} onPress={() => { onChange(o.value); setOpen(false) }} style={{ minHeight: touch.admin, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.sm, backgroundColor: on ? c['accent-soft'] : 'transparent', flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <T v="body" color={on ? c['accent-ink'] : c.ink}>{o.label}</T>
                  {o.sub && <T v="caption" c="ink-muted">{o.sub}</T>}
                </View>
                {on && <Check size={18} color={c['accent-ink']} />}
              </Press>
            )
          })}
        </View>
      </Sheet>
    </>
  )
}

export function SlideAction({ label, doneLabel, onCommit, danger, disabled, disabledLabel, height = 68, icon: Glyph = ChevronsRight }: { label: string; doneLabel: string; onCommit: () => void | Promise<unknown>; danger?: boolean; disabled?: boolean; disabledLabel?: string; height?: number; icon?: typeof ChevronsRight }) {
  const { c } = useTheme()
  const reduced = useReducedMotion()
  const [w, setW] = useState(0)
  const [done, setDone] = useState(false)
  const x = useSharedValue(0)
  const lift = useSharedValue(1)
  const inset = 5
  const thumb = height - inset * 2
  const max = Math.max(1, w - thumb - inset * 2)
  const crossed = useSharedValue(false)
  const onFill = danger ? '#ffffff' : c['on-accent']
  const commit = async () => {
    x.value = withTiming(max, { duration: duration.quick })
    setDone(true)
    await onCommit()
  }
  const pan = usePanGesture({
    enabled: !disabled && !done,
    onBegin: () => {
      'worklet'
      if (!reduced) lift.value = withSpring(1.06, { damping: 18, stiffness: 300 })
    },
    onUpdate: (e) => {
      'worklet'
      const t = e.translationX
      x.value = t < 0 ? t * 0.2 : t > max ? max + (t - max) * 0.15 : t
      const over = x.value >= max * 0.88
      if (over !== crossed.value) {
        crossed.value = over
        if (over) scheduleOnRN(haptic.select)
      }
    },
    onFinalize: () => {
      'worklet'
      lift.value = withSpring(1, { damping: 18, stiffness: 300 })
      if (x.value >= max * 0.88) {
        x.value = withTiming(max, { duration: duration.quick })
        scheduleOnRN(commit)
      } else x.value = withSpring(0, { damping: 40, stiffness: 400, mass: 1 })
    },
  })
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { scale: lift.value }] }))
  const fillStyle = useAnimatedStyle(() => ({ width: Math.max(thumb, x.value + thumb) }))
  const labelStyle = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [0, max * 0.6], [1, 0], Extrapolation.CLAMP) }))
  const Icon = disabled ? Lock : danger ? X : Glyph
  const text = disabled ? disabledLabel ?? label : label
  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${done ? doneLabel : text}. Double tap to confirm.`}
      accessibilityState={{ disabled: !!disabled || done }}
      onAccessibilityTap={() => !disabled && !done && commit()}
      style={{ height, borderRadius: radius.pill, backgroundColor: danger ? c['danger-soft'] : c['surface-2'], borderWidth: 1, borderColor: danger ? alpha(c.danger, 0.35) : c.line, justifyContent: 'center', overflow: 'hidden', opacity: disabled ? 0.6 : 1 }}
    >
      {!disabled && (
        <Animated.View style={[{ position: 'absolute', left: inset, top: inset, bottom: inset, borderRadius: radius.pill, overflow: 'hidden' }, fillStyle]}>
          <View style={{ flex: 1, backgroundColor: danger ? c.danger : c.accent }} />
        </Animated.View>
      )}
      {!done && (
        <Animated.View style={[{ position: 'absolute', left: thumb, right: 16 }, labelStyle]}>
          <T v="button" c={disabled ? 'ink-faint' : danger ? 'danger' : 'ink-muted'} align="center" numberOfLines={1}>{text}</T>
        </Animated.View>
      )}
      {done && (
        <Animated.View entering={reduced ? undefined : FadeInDown.duration(duration.base).easing(Easing.bezier(...ease.out))} style={{ position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Check size={20} color={onFill} strokeWidth={2.4} />
          <T v="button" color={onFill} numberOfLines={1} style={{ fontSize: 17 }}>{doneLabel}</T>
        </Animated.View>
      )}
      {!done && (
        <GestureDetector gesture={pan}>
          <Animated.View style={[{ position: 'absolute', left: inset, width: thumb, height: thumb, borderRadius: radius.pill, backgroundColor: disabled ? c['surface-3'] : danger ? c.danger : '#ffffff', alignItems: 'center', justifyContent: 'center', boxShadow: disabled ? undefined : '0 1px 2px #00000026, 0 2px 6px -2px #00000026' }, thumbStyle]}>
            <Icon size={24} color={disabled ? c['ink-faint'] : danger ? '#ffffff' : c.accent} />
          </Animated.View>
        </GestureDetector>
      )}
    </View>
  )
}
