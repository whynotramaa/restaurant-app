import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react'
import { ScrollView, TextInput, View } from 'react-native'
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutDown, FadeOutUp, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Redirect, router } from 'expo-router'
import { ArrowLeft, ArrowRight, MailOpen } from '@/components/icons'
import { canSignIn, setApiToken, signIn, userSignIn } from '@resto/core'
import { fonts, radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Scribble } from '@/components/brand'
import { Banner, BrandMark, Button, Field, Food, IconButton, Input, T } from '@/components'
import { easeOut, useEnter, useShake } from '@/views/intro/stage'
import { alpha, useKeyboardScroll } from '@/lib/hooks'
import { askPermission } from '@/lib/notify'
import { pathFor, useMe, useUser, viewsFor } from '@/lib/session'

const API = process.env.EXPO_PUBLIC_API_URL
const EMPTY = ['', '', '', '', '', '']
const mask = (email: string) => email.replace(/^(.)(.*)(@.*)$/, (_, a: string, b: string, c: string) => a + '•'.repeat(Math.min(b.length, 6)) + c)

const post = (path: string, body: object) =>
  API ? fetch(`${API}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null) : Promise.resolve(null)

export default function SignIn() {
  const { s, person, views } = useMe()
  const { user } = useUser()
  const { c } = useTheme()
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [code, setCode] = useState(EMPTY)
  const [token, setToken] = useState('')
  const [demo, setDemo] = useState(false)
  const [busy, setBusy] = useState(false)
  const cells = useRef<(ComponentRef<typeof TextInput> | null)[]>([])
  const [focused, setFocused] = useState(-1)
  const [signedIn] = useState(() => !!((person && views.length) || user))
  const insets = useSafeAreaInsets()
  const { kb, ref: scrollRef, onScroll } = useKeyboardScroll()
  const [shakeStyle, shake] = useShake()
  const head = useEnter(0)
  const hero = useEnter(80)
  const copy = useEnter(180)
  const form = useEnter(260)

  if (signedIn) return <Redirect href="/" />

  const isStaff = (value: string) => s.people.some((p) => p.email.toLowerCase() === value.trim().toLowerCase())

  const sendCode = async (value = email) => {
    if (!/^\S+@\S+\.\S+$/.test(value.trim())) return setError('Enter an email address like name@example.com.')
    const r = canSignIn(s, value, { staff: true })
    if (!r.ok && isStaff(value)) return setError(r.reason)
    setError('')
    setBusy(true)
    const res = await post('/api/otp/send', { email: value })
    const local = !res || res.status === 404 || res.status === 405
    const data = res && !local ? await res.json().catch(() => ({})) : {}
    setBusy(false)
    if (!local && (!res?.ok || !data.token)) return setError(data.error ?? 'The code email could not be sent. Try again in a minute.')
    setDemo(local)
    setToken(local ? '' : data.token)
    setCode(EMPTY)
    setStep('code')
    setTimeout(() => cells.current[0]?.focus(), 50)
  }

  const verify = async (digits: string[]) => {
    const value = digits.join('')
    if (value.length < 6 || busy) return
    setBusy(true)
    if (demo) {
      if (value !== '563051') {
        setBusy(false)
        shake()
        return setError('That code does not match. Check the latest email, or send a new code.')
      }
    } else {
      const res = await post('/api/otp/verify', { token, code: value })
      const data = res ? await res.json().catch(() => ({})) : {}
      if (!res?.ok || data.email !== email.trim().toLowerCase()) {
        setBusy(false)
        shake()
        return setError(data.error ?? 'Could not check the code. Try again.')
      }
      setApiToken(data.session)
    }
    if (!isStaff(email)) {
      const { user } = userSignIn(email)
      router.replace(user.onboarded ? '/user' : '/onboarding')
      return
    }
    const r = canSignIn(s, email, { staff: true })
    if (!r.ok) {
      setBusy(false)
      return setError(r.reason)
    }
    signIn(r.person.id)
    askPermission().catch(() => false)
    const v = viewsFor(r.person.roles)
    if (v.length === 1) router.replace(pathFor(v[0]!))
    else router.replace('/switch')
  }

  const setDigit = (i: number, raw: string) => {
    let d = raw.replace(/\D/g, '')
    if (d.length === 2 && code[i]) d = d.replace(code[i]!, '').slice(-1) || d.slice(-1)
    if (d.length > 1) {
      const next = d.slice(0, 6).split('').concat(EMPTY).slice(0, 6)
      setCode(next)
      if (d.length >= 6) cells.current[i]?.blur()
      else cells.current[Math.min(d.length, 5)]?.focus()
      verify(next)
      return
    }
    const next = [...code]
    next[i] = d
    setCode(next)
    setError('')
    if (d && i < 5) cells.current[i + 1]?.focus()
    if (d && next.every(Boolean)) cells.current[i]?.blur()
    verify(next)
  }

  const back = () => {
    setStep('email')
    setError('')
    setCode(EMPTY)
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <Scribble />
      <View style={{ flex: 1, paddingBottom: kb }}>
        <ScrollView ref={scrollRef} onScroll={onScroll} scrollEventThrottle={32} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 16, paddingBottom: kb ? 16 : insets.bottom + 24, paddingHorizontal: 24 }}>
          <Animated.View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 48 }, head]}>
            {step === 'code' ? (
              <IconButton icon={(p) => <ArrowLeft {...p} />} label="Use a different email" onPress={back} />
            ) : (
              <>
                <BrandMark size={28} />
                <T v="cardTitle">{s.settings.restaurant}</T>
              </>
            )}
          </Animated.View>

          <Animated.View style={[{ flex: 1, minHeight: kb ? 24 : 200, alignItems: 'center', justifyContent: 'center' }, hero]}>
            {kb ? null : step === 'email' ? (
              <Animated.View key="trio" entering={FadeIn.duration(400)} exiting={FadeOut.duration(160)} style={{ width: 260, height: 180, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ position: 'absolute', left: 0, top: 44 }}><View style={{ transform: [{ rotate: '-12deg' }] }}><Food name="Chicken steam momo" size={112} /></View></View>
                <View style={{ position: 'absolute', right: 0, top: 52 }}><View style={{ transform: [{ rotate: '10deg' }] }}><Food name="Thakali khana set, veg" size={108} /></View></View>
                <View style={{ zIndex: 2 }}><Food name="Masala chiya" size={148} /></View>
              </Animated.View>
            ) : (
              <Animated.View key="mail" entering={FadeIn.duration(240)} exiting={FadeOut.duration(160)} style={{ width: 120, height: 120, borderRadius: 60, backgroundColor: c['accent-soft'], alignItems: 'center', justifyContent: 'center' }}>
                <MailOpen size={52} color={c['accent-ink']} strokeWidth={1.6} />
              </Animated.View>
            )}
          </Animated.View>

          {step === 'email' ? (
            <Animated.View key="email" entering={FadeInDown.duration(360).easing(easeOut)} exiting={FadeOutUp.duration(160)} style={{ gap: 24 }}>
              <Animated.View style={[{ gap: 10 }, copy]}>
                <T v="headline" accessibilityRole="header" style={{ fontSize: 40, lineHeight: 44, letterSpacing: -0.8 }}>Sign in or join.</T>
                <T v="body" c="ink-muted">We email you a six-digit code, so there is no password to remember. Staff sign in here too.</T>
              </Animated.View>
              <Animated.View style={[{ gap: 12 }, form]}>
                <Field label="Email" error={error || undefined}>
                  <Input
                    value={email}
                    onChangeText={(v) => {
                      setEmail(v)
                      setError('')
                    }}
                    invalid={!!error}
                    placeholder="you@example.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    textContentType="emailAddress"
                    returnKeyType="send"
                    onSubmitEditing={() => sendCode()}
                    accessibilityLabel="Email"
                  />
                </Field>
                <Button block variant="primary" label="Email me a code" loading={busy} icon={(p) => <ArrowRight {...p} />} onPress={() => sendCode()} />
              </Animated.View>
            </Animated.View>
          ) : (
            <Animated.View key="code" entering={FadeInDown.duration(360).easing(easeOut)} exiting={FadeOutDown.duration(160)} style={{ gap: 24 }}>
              <View style={{ gap: 10 }}>
                <T v="headline" accessibilityRole="header" style={{ fontSize: 40, lineHeight: 44, letterSpacing: -0.8 }}>Check your email.</T>
                <T v="body" c="ink-muted">
                  We sent a code to <T v="body">{mask(email)}</T>. It works for 10 minutes.
                </T>
              </View>
              {demo && <Banner tone="accent" body="Local preview, so no email goes out. Use 563051." />}
              <View style={{ gap: 10 }}>
                <Animated.View style={[{ flexDirection: 'row', gap: 8 }, shakeStyle]}>
                  {code.map((d, i) => (
                    <Cell key={i} filled={!!d} error={!!error} active={focused === i}>
                      <TextInput
                        ref={(el) => {
                          cells.current[i] = el
                        }}
                        value={d}
                        onChangeText={(v) => setDigit(i, v)}
                        onFocus={() => setFocused(i)}
                        onBlur={() => setFocused((f) => (f === i ? -1 : f))}
                        onKeyPress={(e) => {
                          if (e.nativeEvent.key === 'Backspace' && !code[i] && i > 0) {
                            const next = [...code]
                            next[i - 1] = ''
                            setCode(next)
                            cells.current[i - 1]?.focus()
                          }
                        }}
                        keyboardType="number-pad"
                        maxLength={6}
                        textContentType={i === 0 ? 'oneTimeCode' : 'none'}
                        autoComplete={i === 0 ? 'one-time-code' : 'off'}
                        accessibilityLabel={`Digit ${i + 1}`}
                        selectionColor={alpha(c.accent, 0.25)}
                        cursorColor={c.accent}
                        style={{ flex: 1, textAlign: 'center', color: c.ink, fontFamily: fonts.medium, fontSize: 32, fontVariant: ['tabular-nums'], padding: 0 }}
                      />
                    </Cell>
                  ))}
                </Animated.View>
                {error ? (
                  <Animated.View entering={FadeInDown.duration(200).easing(easeOut)}>
                    <T v="caption" c="danger" accessibilityRole="alert">{error}</T>
                  </Animated.View>
                ) : null}
              </View>
              <Button block variant="primary" label="Sign in" loading={busy} disabled={code.join('').length < 6} onPress={() => verify(code)} />
              <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
                <Button variant="ghost" size="sm" label="Send a new code" onPress={() => sendCode()} />
              </View>
            </Animated.View>
          )}
        </ScrollView>
      </View>
    </View>
  )
}

function Cell({ filled, error, active, children }: { filled: boolean; error: boolean; active: boolean; children: ReactNode }) {
  const { c } = useTheme()
  const t = useSharedValue(filled ? 1 : 0)
  useEffect(() => {
    t.set(filled ? withSequence(withTiming(1.08, { duration: 90, easing: easeOut }), withTiming(1, { duration: 160, easing: easeOut })) : withTiming(1, { duration: 120 }))
  }, [filled, t])
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: active ? -2 : 0 }, { scale: t.value || 1 }] }))
  return (
    <Animated.View style={[{ flex: 1, height: 64, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: error ? c['danger-soft'] : c.surface, borderWidth: error ? 2 : active ? 1.5 : 1, borderColor: error ? c.danger : active ? c.accent : c['line-strong'], boxShadow: active && !error ? `0 0 0 4px ${c['accent-soft']}` : undefined, flexDirection: 'row' }, a]}>
      {children}
    </Animated.View>
  )
}
