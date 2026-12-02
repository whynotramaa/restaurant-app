import { useEffect, useState, type ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import Animated, { FadeIn, FadeOut, useReducedMotion, withDelay, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { ArrowLeft, X, Moon, Shuffle, Sun, Trees, AppWindow } from '@/components/icons'
import { ALLERGENS, AVOIDS, DIETS, finishOnboarding, SEATING, updateUser, usernameTaken, type Allergen, type DinerDiet, type Seating, type User } from '@resto/core'
import { fonts, radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Button, IconButton, Logo, Press, Switch, T, toast } from '@/components'
import { Scribble } from '@/components/brand'
import { useKeyboard, useLayout } from '@/lib/hooks'
import { useUser } from '@/lib/session'
import { askPermission } from '@/lib/notify'
import { easeOut } from '@/views/intro/stage'
import { BigText, Heat, PartyTable, PickGrid, Wheel } from '@/views/user/kit'
import { MemberCard } from '@/views/user/member'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const pad = (n: number) => String(n).padStart(2, '0')
const YEAR = new Date().getFullYear()

const DIET_ART: Record<DinerDiet, string> = {
  nonveg: 'Butter chicken',
  veg: 'Thakali khana set, veg',
  eggetarian: 'Bara with egg',
  vegan: 'Chana masala',
  jain: 'Dal tadka',
  halal: 'Mutton biryani',
  no_onion_garlic: 'Veg steam momo',
}
const SPICE = [
  { title: 'No heat', sub: 'Keep it gentle' },
  { title: 'Mild', sub: 'A little warmth' },
  { title: 'Medium', sub: 'Proper Nepali heat' },
  { title: 'Hot', sub: 'Bring the timur' },
]
const OCCASIONS = ['Anniversary', 'Partner’s birthday', 'Parent’s birthday', 'Kid’s birthday', 'Work anniversary']
const SEAT_ICON: Record<Seating, typeof Sun> = { any: Shuffle, window: AppWindow, outdoor: Trees, rooftop: Sun, quiet: Moon }
const ALIAS: Record<string, string> = { user: 'name', age: 'birthday', diet: 'eat', allergy: 'eat', likes: 'love', spice: 'love', drinks: 'sip', avoid: 'sip', party: 'table', seat: 'table', ref: 'finish', offers: 'finish' }

type Part = { from: string; title: string; body: string }
const PARTS: Part[] = [
  { from: 'name', title: 'About you', body: 'Two quick ones, so we know who walked in.' },
  { from: 'eat', title: 'Your taste', body: 'Tap what you like. We learn what to put in front of you.' },
  { from: 'table', title: 'Your table', body: 'How you like to sit, and the dates worth a treat.' },
]

const rise = (x: number, y: number, delay = 0, ms = 320) => () => {
  'worklet'
  return {
    initialValues: { opacity: 0, transform: [{ translateX: x }, { translateY: y }] },
    animations: {
      opacity: withDelay(delay, withTiming(1, { duration: ms * 0.75, easing: easeOut })),
      transform: [{ translateX: withDelay(delay, withTiming(0, { duration: ms, easing: easeOut })) }, { translateY: withDelay(delay, withTiming(0, { duration: ms, easing: easeOut })) }],
    },
  }
}

const drop = (m: number) => () => {
  'worklet'
  return {
    initialValues: { opacity: 0, transform: [{ translateY: -36 * m }, { rotate: `${-8 * m}deg` }, { scale: 1 - 0.06 * m }] },
    animations: { opacity: withTiming(1, { duration: 280, easing: easeOut }), transform: [{ translateY: withTiming(0, { duration: 640, easing: easeOut }) }, { rotate: withTiming('0deg', { duration: 640, easing: easeOut }) }, { scale: withTiming(1, { duration: 640, easing: easeOut }) }] },
  }
}

type Step = { key: string; title: string; sub?: string; primary?: string; secondary?: string; onSecondary?: () => void; body: ReactNode; keyboard?: boolean; scroll?: boolean }

function Group({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 16, alignSelf: 'stretch' }}>
      <View style={{ gap: 2 }}>
        <T v="title" accessibilityRole="header">{title}</T>
        {sub ? <T v="bodyS" c="ink-muted">{sub}</T> : null}
      </View>
      {children}
    </View>
  )
}

export default function Onboarding() {
  const { s, user } = useUser()
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const { gutter } = useLayout()
  const kb = useKeyboard()
  const reduced = useReducedMotion()
  const [step, setStepRaw] = useState(0)
  const [dir, setDir] = useState(1)
  const setStep = (n: number) => {
    setDir(n >= step ? 1 : -1)
    setStepRaw(n)
  }
  const [draft, setDraft] = useState<Partial<User>>({})
  const [referral, setReferral] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [occ, setOcc] = useState('')
  const [occDate, setOccDate] = useState(`${pad(new Date().getMonth() + 1)}-01`)
  const { edit } = useLocalSearchParams<{ edit?: string }>()
  const [curtain, setCurtain] = useState<number | null>(edit ? null : 0)
  const [seen, setSeen] = useState<number[]>(edit ? [0, 1, 2] : [0])
  if (!user) return <Redirect href="/sign-in" />
  if (user.onboarded && !done && !edit) return <Redirect href="/user" />
  const v = { ...user, ...draft } as User
  const set = (p: Partial<User>) => {
    setDraft((d) => ({ ...d, ...p }))
    setError('')
  }
  const cats = [...s.categories].sort((a, b) => a.order - b.order)
  const dishOf = (catId: string) => s.menu.find((m) => m.categoryId === catId)?.name ?? ''
  const drinks = s.menu.filter((m) => m.categoryId === 'drinks' || m.categoryId === 'bar').slice(0, 12)
  const age = v.birthYear ? YEAR - v.birthYear : 25
  const month = v.birthday ? Number(v.birthday.slice(0, 2)) : new Date().getMonth() + 1
  const day = v.birthday ? Number(v.birthday.slice(3)) : 1
  const daysIn = new Date(2024, month, 0).getDate()
  const titleCase = (a: string) => a[0]!.toUpperCase() + a.slice(1)

  const steps: Step[] = [
    {
      key: 'name',
      title: 'What should we call you?',
      sub: 'Your name goes on bookings. Your username shows on reviews and referrals.',
      keyboard: true,
      body: (
        <View style={{ alignSelf: 'stretch', gap: 28 }}>
          <BigText value={v.name} onChangeText={(t) => set({ name: t })} placeholder="Your name" autoFocus={!edit || edit === 'name'} autoComplete="name" textContentType="name" accessibilityLabel="Name" returnKeyType="next" />
          <BigText prefix="@" value={v.username} onChangeText={(t) => set({ username: t.replace(/\s/g, '').toLowerCase() })} placeholder="username" autoFocus={edit === 'user'} autoCapitalize="none" autoCorrect={false} accessibilityLabel="Username" returnKeyType="done" onSubmitEditing={() => next()} />
        </View>
      ),
    },
    {
      key: 'birthday',
      title: 'When is your birthday?',
      sub: 'A treat is waiting that week.',
      secondary: 'Skip',
      onSecondary: () => go(),
      body: (
        <View style={{ alignSelf: 'stretch', gap: 28 }}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 3 }}>
              <Wheel rows={3} label="Birthday month" values={MONTHS.map((_, i) => i + 1)} value={month} onChange={(m) => set({ birthday: `${pad(m)}-${pad(Math.min(day, new Date(2024, m, 0).getDate()))}` })} render={(m, on) => <T v={on ? 'title' : 'body'} c={on ? 'ink' : 'ink-muted'}>{MONTHS[m - 1]}</T>} />
            </View>
            <View style={{ flex: 2 }}>
              <Wheel rows={3} key={daysIn} label="Birthday day" values={Array.from({ length: daysIn }, (_, i) => i + 1)} value={Math.min(day, daysIn)} onChange={(d) => set({ birthday: `${pad(month)}-${pad(d)}` })} render={(d, on) => <T v={on ? 'title' : 'body'} c={on ? 'ink' : 'ink-muted'} tabular>{d}</T>} />
            </View>
          </View>
          <View style={{ gap: 8 }}>
            <T v="label" c="ink-muted" align="center">Your age</T>
            <View style={{ marginHorizontal: -gutter }}>
              <Wheel horizontal size={64} label="Age" values={Array.from({ length: 78 }, (_, i) => i + 13)} value={age} onChange={(a) => set({ birthYear: YEAR - a })} render={(a, on) => <T v={on ? 'displayM' : 'title'} c={on ? 'ink' : 'ink-muted'} tabular style={{ height: 64, lineHeight: 64 }}>{a}</T>} />
            </View>
          </View>
        </View>
      ),
    },
    {
      key: 'eat',
      title: 'How do you eat?',
      sub: 'Pick your diet, then anything you are allergic to.',
      scroll: true,
      body: (
        <View style={{ alignSelf: 'stretch', gap: 36 }}>
          <Group title="Diet" sub="Pick one.">
            <PickGrid single label="Diet" items={(Object.keys(DIETS) as DinerDiet[]).map((d) => ({ value: d, label: DIETS[d], name: DIET_ART[d] }))} value={[v.diet]} onChange={([d]) => d && set({ diet: d })} />
          </Group>
          <Group title="Allergies" sub="We warn you before you add a dish, and tell the kitchen.">
            <PickGrid label="Allergies" items={(Object.keys(ALLERGENS) as Allergen[]).map((a) => ({ value: a, label: ALLERGENS[a], name: `ing ${a}` }))} value={v.allergies} onChange={(a) => set({ allergies: a })} />
          </Group>
        </View>
      ),
    },
    {
      key: 'love',
      title: 'What do you love?',
      sub: 'Tap everything that sounds good.',
      scroll: true,
      body: (
        <View style={{ alignSelf: 'stretch', gap: 36 }}>
          <Group title="Dishes">
            <PickGrid label="Dishes you like" items={cats.map((cat) => ({ value: cat.id, label: cat.name, name: dishOf(cat.id) }))} value={v.likes} onChange={(l) => set({ likes: l })} />
          </Group>
          <Group title="Spice" sub="Drag to set your heat.">
            <Heat label="Spice level" levels={SPICE} value={v.spice} onChange={(i) => set({ spice: i })} />
          </Group>
        </View>
      ),
    },
    {
      key: 'sip',
      title: 'Drinks and skips',
      sub: 'What you like to drink, and what you would rather leave out.',
      scroll: true,
      body: (
        <View style={{ alignSelf: 'stretch', gap: 36 }}>
          {drinks.length ? (
            <Group title="Drinks">
              <PickGrid label="Drinks" items={drinks.map((m) => ({ value: m.id, label: m.name, name: m.name }))} value={v.drinks} onChange={(d) => set({ drinks: d })} />
            </Group>
          ) : null}
          <Group title="Leave out" sub="Not an allergy, just not for you.">
            <PickGrid label="Ingredients you skip" items={AVOIDS.map((a) => ({ value: a, label: titleCase(a), name: `ing ${a}` }))} value={v.avoid} onChange={(a) => set({ avoid: a })} />
          </Group>
        </View>
      ),
    },
    {
      key: 'table',
      title: 'How do you like to sit?',
      sub: 'Bookings start with this.',
      scroll: true,
      body: (
        <View style={{ alignSelf: 'stretch', gap: 36 }}>
          <Group title="Usually how many of you?">
            <View style={{ alignItems: 'center', gap: 12 }}>
              <View style={{ marginHorizontal: -gutter, alignSelf: 'stretch' }}>
                <Wheel horizontal size={72} label="Party size" values={Array.from({ length: 20 }, (_, i) => i + 1)} value={v.party} onChange={(p) => set({ party: p })} render={(p, on) => <T v={on ? 'displayL' : 'displayM'} c={on ? 'ink' : 'ink-muted'} tabular style={{ height: 80, lineHeight: 80 }}>{p}</T>} />
              </View>
              <PartyTable value={v.party} />
            </View>
          </Group>
          <Group title="Favourite spot">
            <PickGrid single label="Seating" items={(Object.keys(SEATING) as Seating[]).map((k) => ({ value: k, label: SEATING[k], icon: (p) => { const I = SEAT_ICON[k]; return <I size={p.size} color={p.color} strokeWidth={1.6} /> } }))} value={[v.seating]} onChange={([k]) => k && set({ seating: k })} />
          </Group>
        </View>
      ),
    },
    {
      key: 'occasion',
      title: 'A date to remember?',
      sub: 'We send a treat the week before.',
      primary: occ ? 'Remember it' : 'Next',
      body: (
        <View style={{ alignSelf: 'stretch', alignItems: 'center', gap: 20 }}>
          {v.occasions.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
              {v.occasions.map((o) => (
                <Press key={o.label} onPress={() => set({ occasions: v.occasions.filter((x) => x.label !== o.label) })} accessibilityLabel={`Forget ${o.label}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingLeft: 14, paddingRight: 10, borderRadius: radius.pill, backgroundColor: c['accent-soft'] }}>
                  <T v="bodySM" c="accent-ink">{o.label} · {Number(o.date.slice(3))} {MONTHS[Number(o.date.slice(0, 2)) - 1]!.slice(0, 3)}</T>
                  <X size={16} color={c['accent-ink']} />
                </Press>
              ))}
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
            {OCCASIONS.map((o) => (
              <Press key={o} onPress={() => setOcc(occ === o ? '' : o)} scale={0.96} accessibilityRole="radio" accessibilityState={{ selected: occ === o }} accessibilityLabel={o} style={{ height: 44, paddingHorizontal: 16, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: occ === o ? c['accent-soft'] : c['surface-2'], borderWidth: 1.5, borderColor: occ === o ? c.accent : 'transparent' }}>
                <T v="bodySM" color={occ === o ? c['accent-ink'] : c.ink}>{o}</T>
              </Press>
            ))}
          </View>
          {occ ? (
            <Animated.View entering={FadeIn.duration(180)} style={{ flexDirection: 'row', gap: 12, alignSelf: 'stretch' }}>
              <View style={{ flex: 3 }}>
                <Wheel rows={3} label={`${occ} month`} values={MONTHS.map((_, i) => i + 1)} value={Number(occDate.slice(0, 2))} onChange={(m) => setOccDate(`${pad(m)}-${pad(Math.min(Number(occDate.slice(3)), new Date(2024, m, 0).getDate()))}`)} render={(m, on) => <T v={on ? 'title' : 'body'} c={on ? 'ink' : 'ink-muted'}>{MONTHS[m - 1]}</T>} />
              </View>
              <View style={{ flex: 2 }}>
                <Wheel rows={3} key={occDate.slice(0, 2)} label={`${occ} day`} values={Array.from({ length: new Date(2024, Number(occDate.slice(0, 2)), 0).getDate() }, (_, i) => i + 1)} value={Number(occDate.slice(3))} onChange={(d) => setOccDate(`${occDate.slice(0, 2)}-${pad(d)}`)} render={(d, on) => <T v={on ? 'title' : 'body'} c={on ? 'ink' : 'ink-muted'} tabular>{d}</T>} />
              </View>
            </Animated.View>
          ) : null}
        </View>
      ),
    },
    {
      key: 'finish',
      title: 'Last bit',
      sub: 'A friend’s code gets you both points after your first visit.',
      primary: edit ? 'Save' : 'Finish',
      keyboard: true,
      body: (
        <View style={{ alignSelf: 'stretch', gap: 28 }}>
          {!edit || edit === 'ref' ? <BigText value={referral} onChangeText={(t) => setReferral(t.toUpperCase().replace(/\s/g, ''))} placeholder="FRIEND CODE" autoCapitalize="characters" autoCorrect={false} accessibilityLabel="Referral code" /> : null}
          <View style={{ borderRadius: radius.md, backgroundColor: c['surface-2'], paddingHorizontal: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 64, borderBottomWidth: 1, borderBottomColor: c.line }}>
              <View style={{ flex: 1 }}>
                <T v="bodySM">Offers by email</T>
                <T v="bodyS" c="ink-muted">A few a month at most.</T>
              </View>
              <Switch label="Offers by email" value={v.emailOffers} onChange={(on) => set({ emailOffers: on })} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 64 }}>
              <T v="bodySM" style={{ flex: 1 }}>Remind me before bookings</T>
              <Switch label="Booking reminders" value={v.push.bookings} onChange={(on) => set({ push: { ...v.push, bookings: on } })} />
            </View>
          </View>
        </View>
      ),
    },
  ]

  function go() {
    setError('')
    if (step >= steps.length - 1) return
    const n = step + 1
    const part = PARTS.findIndex((x) => x.from === steps[n]!.key)
    if (part > 0 && !seen.includes(part)) {
      setSeen([...seen, part])
      setCurtain(part)
    }
    setStep(n)
  }

  function finish(extra: Partial<User> = {}) {
    updateUser({ ...draft, ...extra, name: v.name.trim(), username: v.username.trim().toLowerCase() })
    const r = finishOnboarding(referral)
    if (!r.ok) {
      setStep(steps.findIndex((x) => x.key === 'finish'))
      return setError(r.msg)
    }
    if (v.push.bookings || v.emailOffers) askPermission().catch(() => false)
    setDone(true)
  }

  const at = edit ? Math.max(0, steps.findIndex((x) => x.key === (ALIAS[edit] ?? edit))) : step

  function next() {
    const key = steps[at]!.key
    const fill: Partial<User> = {}
    if (key === 'name') {
      if (!v.name.trim()) return setError('Type your name to carry on.')
      const u = (v.username || v.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20)).trim().toLowerCase()
      if (!/^[a-z0-9_.]{3,20}$/.test(u)) return setError('Usernames are 3 to 20 letters, numbers, dots or underscores.')
      if (usernameTaken(s, u)) return setError('Someone already has that username. Try another.')
      fill.username = u
    }
    if (key === 'birthday') {
      if (!v.birthYear) fill.birthYear = YEAR - age
      if (!v.birthday) fill.birthday = `${pad(month)}-${pad(day)}`
    }
    if (key === 'occasion' && occ) fill.occasions = [...v.occasions.filter((o) => o.label !== occ), { label: occ, date: occDate }]
    const patch = { ...draft, ...fill, name: v.name.trim(), username: (fill.username ?? v.username).trim().toLowerCase() }
    if (edit) {
      updateUser(patch)
      toast('Saved.')
      return router.back()
    }
    if (occ) setOcc('')
    if (key === 'finish') return finish(fill)
    updateUser(patch)
    if (Object.keys(fill).length) set(fill)
    go()
  }

  if (done) return <Done name={v.name.split(' ')[0] ?? ''} points={s.loyalty.welcome} />

  const cur = steps[at]!
  const starts = PARTS.map((x) => steps.findIndex((y) => y.key === x.from))
  const partAt = (i: number) => starts.filter((x) => x <= i).length - 1
  const intro = curtain !== null
  const part = curtain ?? partAt(at)
  const P = PARTS[part]!
  const from = starts[part]!
  const to = starts[part + 1] ?? steps.length
  const optional = !edit && !intro && !cur.secondary && cur.key !== 'name' && cur.key !== 'finish'
  const dy = reduced ? 0 : -24 * dir
  const view = intro ? `intro-${part}` : cur.key
  const scroll = !intro && cur.scroll
  const back = () => {
    setError('')
    setCurtain(null)
    setStep(step - 1)
  }
  const head = (
    <View style={{ alignItems: scroll ? 'flex-start' : 'center', gap: 8, alignSelf: 'stretch' }}>
      <T v="statLabel" c="accent-ink" tabular>{intro ? `Part ${part + 1} of ${PARTS.length}` : edit ? P.title : `${P.title} · ${step - from + 1} of ${to - from}`}</T>
      <T v="headline" align={scroll ? 'left' : 'center'} accessibilityRole="header" style={{ fontFamily: fonts.medium, fontSize: intro ? 40 : 30, lineHeight: intro ? 46 : 36, letterSpacing: intro ? -1.2 : -0.8 }}>{intro ? P.title : cur.title}</T>
      {intro || cur.sub ? <T v="body" c="ink-muted" align={scroll ? 'left' : 'center'} style={{ maxWidth: 360 }}>{intro ? P.body : cur.sub}</T> : null}
    </View>
  )
  const content = (
    <Animated.View key={view} entering={rise(0, dy)} exiting={FadeOut.duration(120)} style={{ alignItems: 'center', gap: 32 }}>
      {head}
      {intro ? (
        <View style={{ alignItems: 'center', gap: 14 }}>
          {steps.slice(from, to).map((x, i) => (
            <Animated.View key={x.key} entering={rise(0, reduced ? 0 : -10, 100 + i * 50)}>
              <T v="body" c="ink-muted" align="center" numberOfLines={1}>{x.title}</T>
            </Animated.View>
          ))}
        </View>
      ) : (
        cur.body
      )}
      {error ? <Animated.View entering={FadeIn.duration(160)}><T v="bodySM" c="danger" align="center" accessibilityRole="alert">{error}</T></Animated.View> : null}
    </Animated.View>
  )
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top + 8 }}>
      {intro || ['name', 'birthday', 'finish'].includes(cur.key) ? <Scribble /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, height: 48, paddingHorizontal: gutter }}>
        <View style={{ width: 44 }}>{edit ? <IconButton icon={(p) => <X {...p} />} label="Close" onPress={() => router.back()} /> : step > 0 ? <IconButton icon={(p) => <ArrowLeft {...p} />} label="Back" onPress={back} /> : <Logo size={36} />}</View>
        <View style={{ flex: 1 }} accessible accessibilityLabel={edit ? undefined : `${P.title}, question ${step - from + 1} of ${to - from}`}>
          {!edit ? <Progress starts={starts} count={steps.length} at={step} /> : null}
        </View>
        <View style={{ width: 44, alignItems: 'flex-end' }}>
          {optional ? <Press onPress={go} accessibilityLabel="Skip this question" style={{ height: 44, justifyContent: 'center' }}><T v="bodySM" c="ink-muted">Skip</T></Press> : null}
        </View>
      </View>

      {scroll ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 24, paddingBottom: 32 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {content}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: gutter, paddingVertical: 16 }}>{content}</View>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingTop: 12, paddingBottom: kb ? kb + 12 : insets.bottom + 16, borderTopWidth: scroll ? 1 : 0, borderTopColor: c.line, backgroundColor: scroll ? c.canvas : 'transparent' }}>
        {!intro && !edit && cur.secondary ? <Button variant="ghost" label={cur.secondary} onPress={cur.onSecondary} style={{ paddingHorizontal: 12 }} /> : null}
        <Button variant="primary" label={intro ? 'Let’s go' : edit ? 'Save' : cur.primary ?? 'Next'} onPress={intro ? () => setCurtain(null) : next} style={{ flex: 1 }} />
      </View>
    </View>
  )
}

function Progress({ starts, count, at }: { starts: number[]; count: number; at: number }) {
  const { c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {starts.map((from, i) => {
        const to = starts[i + 1] ?? count
        const f = Math.max(0, Math.min(1, (at - from + 1) / (to - from)))
        return (
          <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: c['surface-3'], overflow: 'hidden' }}>
            <Animated.View style={{ width: `${f * 100}%`, height: 4, borderRadius: 2, backgroundColor: c.accent, transitionProperty: 'width', transitionDuration: 320, transitionTimingFunction: 'ease-out' }} />
          </View>
        )
      })}
    </View>
  )
}

function Count({ to, color }: { to: number; color: string }) {
  const reduced = useReducedMotion()
  const [n, setN] = useState(reduced ? to : 0)
  useEffect(() => {
    if (reduced) return
    const t0 = Date.now() + 420
    const id = setInterval(() => {
      const k = Math.min(1, Math.max(0, (Date.now() - t0) / 900))
      setN(Math.round(to * (1 - Math.pow(1 - k, 3))))
      if (k >= 1) clearInterval(id)
    }, 16)
    return () => clearInterval(id)
  }, [to, reduced])
  return <T v="displayL" tabular color={color} style={{ fontSize: 44, lineHeight: 48 }}>+{n}</T>
}

function Done({ name, points }: { name: string; points: number }) {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const { gutter } = useLayout()
  const reduced = useReducedMotion()
  const m = reduced ? 0 : 1
  const { width } = useLayout()
  const now = new Date()
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 10, paddingHorizontal: 10 }}>
      <Scribble />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ transform: [{ rotate: '-4deg' }] }}>
          <Animated.View entering={drop(m)}>
            <MemberCard width={Math.min(340, width - 48)} name={name} points={points} tier="Regular" tierId="regular" foot={`Member since ${now.getDate()} ${MONTHS[now.getMonth()]!.slice(0, 3)} ${now.getFullYear()}`} extra={<Count to={points} color="#FFF2BA" />} />
          </Animated.View>
        </View>
      </View>
      <Animated.View entering={rise(0, reduced ? 0 : 28, 220, 420)} style={{ paddingHorizontal: gutter - 10, gap: 28 }}>
        <View style={{ alignItems: 'center', gap: 8 }}>
          <T v="headline" align="center" accessibilityRole="header" style={{ fontSize: 34, lineHeight: 40, letterSpacing: -0.6 }}>Welcome, {name}.</T>
          <T v="body" c="ink-muted" align="center">Your welcome points are on your card, and a masala chiya is waiting in your offers.</T>
        </View>
        <View>
          <Button block variant="primary" label="Open my card" onPress={() => router.replace('/user')} />
        </View>
      </Animated.View>
    </View>
  )
}
