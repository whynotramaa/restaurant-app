import { memo, useEffect, useMemo, useState } from 'react'
import { ScrollView, View } from 'react-native'
import Animated, { Easing, FadeIn, interpolate, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { router, useLocalSearchParams } from 'expo-router'
import { Check, Clock, Heart, Minus, Plus, ShoppingBag, TriangleAlert } from '@/components/icons'
import { allergensIn, ALLERGENS, avoidsIn, dietOk, DIETS, draftTotal, saveCustom, toggleFavourite, type MenuItem, type ModGroup } from '@resto/core'
import { radius, touch } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Banner, Chip, Diet, Empty, Food, Input, Press, SearchInput, Sheet, Spice, Switch, T } from '@/components'
import Svg, { Circle } from 'react-native-svg'
import { useUser } from '@/lib/session'
import { cart, useCart } from '@/lib/cart'
import { useMoney } from '@/lib/money'
import { haptic, useLayout } from '@/lib/hooks'
import { UserScreen } from '@/views/user/head'

const ease = Easing.bezier(0.23, 1, 0.32, 1)
type Filter = 'fits' | 'all' | 'veg' | 'nonveg' | 'saved'

export default function UserMenu() {
  const { s, user } = useUser()
  const { c } = useTheme()
  const { m } = useMoney()
  const lines = useCart()
  const strict = !!user && user.diet !== 'nonveg' && user.diet !== 'halal'
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>(strict ? 'fits' : 'all')
  const [cat, setCat] = useState<string>()
  const [open, setOpen] = useState<MenuItem>()
  const { item } = useLocalSearchParams<{ item?: string }>()
  const [seen, setSeen] = useState<string>()
  if (item !== seen) {
    setSeen(item)
    const hit = item ? s.menu.find((x) => x.id === item) : undefined
    if (hit) setOpen(hit)
  }
  useEffect(() => {
    if (item) router.setParams({ item: undefined })
  }, [item])
  const cats = useMemo(() => {
    const liked = user?.likes ?? []
    return [...s.categories].sort((a, b) => Number(liked.includes(b.id)) - Number(liked.includes(a.id)) || a.order - b.order)
  }, [s.categories, user?.likes])
  const required = useMemo(() => new Set(s.modGroups.filter((g: ModGroup) => g.min > 0).map((g) => g.id)), [s.modGroups])
  if (!user) return null

  const text = q.trim().toLowerCase()
  const list = s.menu.filter((it) => {
    if (text && !it.name.toLowerCase().includes(text)) return false
    if (filter === 'fits') return dietOk(it, user.diet)
    if (filter === 'veg') return it.diet === 'veg'
    if (filter === 'nonveg') return it.diet !== 'veg'
    if (filter === 'saved') return user.favourites.includes(it.id)
    return true
  })
  const groups = cats.map((x) => ({ cat: x, items: list.filter((it) => it.categoryId === x.id) })).filter((g) => g.items.length)
  const shown = cat ? groups.filter((g) => g.cat.id === cat) : groups
  const count = lines.reduce((a, l) => a + l.qty, 0)
  const needs = (it: MenuItem) => it.modGroupIds.some((g) => required.has(g)) || allergensIn(it, user).length > 0
  const dish = (it: MenuItem, i: number) => <DishRow key={it.id} item={it} index={i} fav={user.favourites.includes(it.id)} allergic={allergensIn(it, user).length > 0} sheet={needs(it)} onOpen={setOpen} />
  const filters: { value: Filter; label: string }[] = [...(strict ? [{ value: 'fits' as const, label: DIETS[user.diet] }] : []), { value: 'all', label: 'All' }, { value: 'veg', label: 'Veg' }, { value: 'nonveg', label: 'Non-veg' }, { value: 'saved', label: `Saved${user.favourites.length ? ` ${user.favourites.length}` : ''}` }]

  return (
    <UserScreen
      title="Menu"
      footer={
        count ? (
          <Animated.View entering={FadeIn.duration(180).easing(ease)}>
            <Press onPress={() => router.push('/user/cart')} scale={0.97} accessibilityLabel={`Your order, ${count} items, ${m(draftTotal(s, lines))}`} style={{ height: 60, borderRadius: radius.pill, backgroundColor: c.ink, flexDirection: 'row', alignItems: 'center', paddingLeft: 8, paddingRight: 8, gap: 12, boxShadow: c['shadow-2'] }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
                <ShoppingBag size={20} color={c['on-accent']} />
              </View>
              <T v="bodySM" color={c.canvas} style={{ flex: 1 }} tabular>{count} {count === 1 ? 'item' : 'items'}</T>
              <T v="numeric" color={c.canvas} tabular style={{ paddingRight: 12 }}>{m(draftTotal(s, lines))}</T>
            </Press>
          </Animated.View>
        ) : undefined
      }
    >
      <View style={{ gap: 12 }}>
        <SearchInput value={q} onChange={setQ} placeholder="Search momo, biryani, lassi" />
        <Chips items={filters} value={filter} onChange={setFilter} label="Diet" />
        <Chips items={[{ value: '', label: 'Everything' }, ...groups.map((g) => ({ value: g.cat.id, label: g.cat.name }))]} value={cat ?? ''} onChange={(v) => setCat(v || undefined)} label="Course" />
      </View>

      {user.allergies.length ? <Banner body={`Dishes with ${user.allergies.map((a) => ALLERGENS[a].toLowerCase()).join(', ')} show a warning. Tell your server about a serious allergy too.`} /> : null}

      {!shown.length ? (
        <Empty art="plate" title="Nothing matches" body="Clear the search or pick another filter to see more dishes." />
      ) : (
        shown.map((g) => (
          <View key={g.cat.id} style={{ gap: 4 }}>
            <Heading title={g.cat.name} n={g.items.length} />
            {g.items.map((it, i) => dish(it, i))}
          </View>
        ))
      )}
      <ItemSheet item={open} onClose={() => setOpen(undefined)} />
    </UserScreen>
  )
}

function Heading({ title, n }: { title: string; n: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingTop: 8, paddingBottom: 4 }}>
      <T v="title" accessibilityRole="header" numberOfLines={1} style={{ flexShrink: 1 }}>{title}</T>
      <T v="caption" c="ink-faint" tabular>{n}</T>
    </View>
  )
}

function Chips<V extends string>({ items, value, onChange, label }: { items: { value: V; label: string }[]; value: V; onChange: (v: V) => void; label: string }) {
  const { gutter } = useLayout()
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -gutter }} contentContainerStyle={{ paddingHorizontal: gutter, gap: 8 }} accessibilityRole="tablist" accessibilityLabel={label}>
      {items.map((x) => <Chip key={x.value} radio label={x.label} selected={value === x.value} onPress={() => onChange(x.value)} />)}
    </ScrollView>
  )
}

const POPS = ['pop-butter', 'pop-mint', 'pop-sky', 'accent', 'pop-rose'] as const

const DishRow = memo(function DishRow({ item, index, fav, allergic, sheet, onOpen }: { item: MenuItem; index: number; fav: boolean; allergic: boolean; sheet: boolean; onOpen: (m: MenuItem) => void }) {
  const { c } = useTheme()
  const { m } = useMoney()
  const pop = c[POPS[index % POPS.length]!]
  const out = !item.available
  const media = (
    <View style={{ width: 120, alignItems: 'center', opacity: out ? 0.4 : 1 }}>
      <View style={{ width: 120, height: 120, borderRadius: 60, overflow: 'hidden', backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={120} height={120} style={{ position: 'absolute' }}>
          <Circle cx={60} cy={60} r={60} fill={pop} fillOpacity={0.16} />
        </Svg>
        <Food name={item.name} art={item.art} size={116} />
      </View>
      {fav ? <View style={{ position: 'absolute', top: 2, right: 2, width: 26, height: 26, borderRadius: 13, backgroundColor: c.canvas, alignItems: 'center', justifyContent: 'center' }}><Heart size={13} color={c.accent} fill={c.accent} /></View> : null}
      <View style={{ marginTop: -18 }}>{out ? null : <AddButton item={item} sheet={sheet} onOpen={onOpen} />}</View>
    </View>
  )
  return (
    <Press onPress={() => onOpen(item)} disabled={out} scale={0.99} accessibilityLabel={`${item.name}, ${m(item.price)}${allergic ? ', contains something you are allergic to' : ''}${out ? ', sold out' : ''}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 20, borderBottomWidth: 1, borderBottomColor: c.line }}>
      <View style={{ flex: 1, gap: 6, opacity: out ? 0.4 : 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Diet veg={item.diet === 'veg'} />
          {item.spice > 0 ? <Spice level={item.spice} /> : null}
          {allergic ? <TriangleAlert size={14} color={c.danger} /> : null}
        </View>
        <T v="cardTitle" numberOfLines={2} style={{ fontSize: 18, lineHeight: 24 }}>{item.name}</T>
        {item.description ? <T v="bodyS" c="ink-muted" numberOfLines={2} style={{ lineHeight: 21 }}>{out ? 'Sold out for now. Back soon.' : item.description}</T> : null}
        <T v="numeric" tabular style={{ fontSize: 16, marginTop: 2 }}>{m(item.price)}</T>
      </View>
      {media}
    </Press>
  )
})

function AddButton({ item, sheet, onOpen }: { item: MenuItem; sheet: boolean; onOpen: (m: MenuItem) => void }) {
  const { c } = useTheme()
  const lines = useCart()
  const i = lines.findIndex((l) => l.itemId === item.id && !l.mods && !l.note)
  const qty = i >= 0 ? lines[i]!.qty : 0
  const t = useSharedValue(qty ? 1 : 0)
  useEffect(() => {
    t.value = withTiming(qty ? 1 : 0, { duration: 240, easing: ease })
  }, [qty, t])
  const from = c.ink
  const to = c.accent
  const box = useAnimatedStyle(() => ({ width: interpolate(t.value, [0, 1], [88, 118]), backgroundColor: interpolateColor(t.value, [0, 1], [from, to]) }))
  const inner = useAnimatedStyle(() => ({ opacity: t.value }))
  const add = () => {
    if (sheet) return onOpen(item)
    haptic.add()
    cart.add({ itemId: item.id, qty: 1, extra: 0, course: 1 })
  }
  const step = (d: number) => {
    haptic.add()
    if (i >= 0) cart.setQty(i, qty + d)
  }
  return (
    <Animated.View style={[{ height: 38, borderRadius: 19, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: c.canvas }, box]}>
      {qty ? (
        <Animated.View style={[{ flex: 1, flexDirection: 'row', alignItems: 'center' }, inner]}>
          <Press onPress={() => step(-1)} scale={1} hitSlop={6} accessibilityLabel={`One fewer ${item.name}`} style={{ width: 32, height: 36, alignItems: 'center', justifyContent: 'center' }}>
            <Minus size={16} color={c['on-accent']} strokeWidth={2.4} />
          </Press>
          <T v="bodySM" tabular align="center" color={c['on-accent']} style={{ flex: 1 }}>{qty}</T>
          <Press onPress={() => step(1)} scale={1} hitSlop={6} accessibilityLabel={`One more ${item.name}`} style={{ width: 32, height: 36, alignItems: 'center', justifyContent: 'center' }}>
            <Plus size={16} color={c['on-accent']} strokeWidth={2.4} />
          </Press>
        </Animated.View>
      ) : (
        <Press onPress={add} scale={0.96} hitSlop={6} accessibilityLabel={`Add ${item.name}`} style={{ flex: 1, height: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          <Plus size={15} color={c.canvas} strokeWidth={2.4} />
          <T v="bodySM" color={c.canvas}>Add</T>
        </Press>
      )}
    </Animated.View>
  )
}

function ItemSheet({ item: target, onClose }: { item?: MenuItem; onClose: () => void }) {
  const { s, user } = useUser()
  const { c } = useTheme()
  const { m } = useMoney()
  const [qty, setQty] = useState(1)
  const [picked, setPicked] = useState<Record<string, string[]>>({})
  const [note, setNote] = useState('')
  const [keep, setKeep] = useState(false)
  const [warned, setWarned] = useState(false)
  const [added, setAdded] = useState(false)
  const [last, setLast] = useState<string>()
  const [shown, setShown] = useState(target)
  if (target && target !== shown) setShown(target)
  if (!target && last) setLast(undefined)
  const item = target ?? shown
  if (target && item && item.id !== last) {
    const saved = user?.saved?.[item.id]
    const groups = s.modGroups.filter((g) => item.modGroupIds.includes(g.id))
    setLast(item.id)
    setQty(1)
    setPicked(Object.fromEntries(groups.map((g) => [g.id, g.options.filter((o) => saved?.options.includes(o.id)).map((o) => o.id)])))
    setNote(saved?.note ?? '')
    setKeep(!!saved)
    setWarned(false)
    setAdded(false)
  }
  useEffect(() => {
    if (!added) return
    const t = setTimeout(onClose, 650)
    return () => clearTimeout(t)
  }, [added, onClose])
  if (!item || !user) return <Sheet open={false} onClose={onClose}><View /></Sheet>
  const groups = s.modGroups.filter((g) => item.modGroupIds.includes(g.id))
  const options = groups.flatMap((g) => g.options.filter((o) => picked[g.id]?.includes(o.id)))
  const extra = options.reduce((a, o) => a + o.price, 0)
  const missing = groups.find((g) => (picked[g.id]?.length ?? 0) < g.min)
  const allergies = allergensIn(item, user)
  const avoids = avoidsIn(item, user)
  const fav = user.favourites.includes(item.id)
  const pick = (gid: string, oid: string, max: number) => {
    setPicked((p) => {
      const cur = p[gid] ?? []
      if (cur.includes(oid)) return { ...p, [gid]: cur.filter((x) => x !== oid) }
      return { ...p, [gid]: max === 1 ? [oid] : cur.length >= max ? cur : [...cur, oid] }
    })
  }
  const add = () => {
    if (added) return
    if (allergies.length && !warned) {
      return setWarned(true)
    }
    saveCustom(item.id, keep ? { options: options.map((o) => o.id), note: note.trim() || undefined } : undefined)
    cart.add({ itemId: item.id, qty, mods: options.map((o) => o.name).join(', ') || undefined, extra, note: note.trim() || undefined, course: 1 })
    haptic.add()
    setAdded(true)
  }
  const bg = added ? c.success : missing ? c['surface-2'] : warned ? c.danger : c.accent
  const fg = added ? c.canvas : missing ? c['ink-faint'] : c['on-accent']
  const label = added ? `Added ${qty}` : missing ? `Choose ${missing.name.toLowerCase()}` : warned ? 'Add anyway' : `Add · ${m((item.price + extra) * qty)}`
  return (
    <Sheet
      open={!!target}
      onClose={onClose}
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Press onPress={() => { toggleFavourite(item.id) }} scale={0.96} accessibilityLabel={fav ? 'Remove from saved' : 'Save this dish'} accessibilityState={{ selected: fav }} style={{ width: touch.staff, height: touch.staff, borderRadius: radius.pill, backgroundColor: c['surface-2'], borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
            <Heart size={22} color={fav ? c.accent : c.ink} fill={fav ? c.accent : 'transparent'} />
          </Press>
          <Animated.View style={{ flex: 1, height: touch.staff, borderRadius: radius.pill, backgroundColor: bg, overflow: 'hidden', transitionProperty: 'backgroundColor', transitionDuration: 220 }}>
            <Press onPress={add} disabled={!!missing} scale={0.98} accessibilityLabel={label} accessibilityLiveRegion="polite" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              {added ? <Animated.View entering={FadeIn.duration(160)}><Check size={20} color={fg} strokeWidth={2.6} /></Animated.View> : null}
              <T v="button" color={fg} tabular numberOfLines={1}>{label}</T>
            </Press>
          </Animated.View>
        </View>
      }
    >
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Food name={item.name} art={item.art} size={240} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Diet veg={item.diet === 'veg'} />
          <T v="headlineS" align="center" accessibilityRole="header" style={{ flexShrink: 1 }}>{item.name}</T>
        </View>
        <T v="bodyS" c="ink-muted" align="center">{item.description}</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pill>{m(item.price)}</Pill>
          <Pill icon={<Clock size={14} color={c['ink-muted']} />}>{`${item.prepMin} min`}</Pill>
          {item.spice > 0 ? <Pill><Spice level={item.spice} /></Pill> : null}
        </View>
      </View>

      {allergies.length ? (
        <View style={{ flexDirection: 'row', gap: 12, padding: 16, borderRadius: radius.md, backgroundColor: c['danger-soft'] }}>
          <TriangleAlert size={20} color={c.danger} />
          <T v="bodyS" style={{ flex: 1 }}>{`Contains ${allergies.map((a) => ALLERGENS[a].toLowerCase()).join(' and ')}, which you listed as an allergy.${warned ? ' Tap Add anyway to order it, and tell your server.' : ''}`}</T>
        </View>
      ) : null}
      {avoids.length ? <Banner body={`Has ${avoids.join(' and ')}, which you skip. Ask in the note to leave it out.`} /> : null}

      {groups.map((g) => (
        <View key={g.id} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <T v="cardTitle">{g.name}</T>
            <T v="caption" c="ink-muted">{g.min ? (g.max === 1 ? 'Pick one' : `Pick ${g.min} to ${g.max}`) : g.max === 1 ? 'Optional' : `Up to ${g.max}`}</T>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -24 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 24 }}>
            {g.options.map((o) => {
              const on = !!picked[g.id]?.includes(o.id)
              return (
                <Press key={o.id} onPress={() => pick(g.id, o.id, g.max)} scale={0.97} accessibilityRole={g.max === 1 ? 'radio' : 'checkbox'} accessibilityState={{ checked: on }} accessibilityLabel={`${o.name}${o.price ? `, plus ${m(o.price)}` : ''}`} style={{ width: 128, minHeight: 88, borderRadius: radius.md, padding: 14, gap: 6, justifyContent: 'space-between', backgroundColor: on ? c['accent-soft'] : c['surface-2'] }}>
                  <T v="bodySM" numberOfLines={2} color={on ? c['accent-ink'] : c.ink}>{o.name}</T>
                  <T v="caption" tabular color={on ? c['accent-ink'] : c['ink-muted']}>{o.price ? `+${m(o.price)}` : 'Included'}</T>
                </Press>
              )
            })}
          </ScrollView>
        </View>
      ))}

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T v="cardTitle">How many</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, padding: 4, borderRadius: radius.pill, backgroundColor: c['surface-2'] }} accessible accessibilityRole="adjustable" accessibilityLabel="Quantity" accessibilityValue={{ min: 1, max: 20, now: qty }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => setQty(Math.min(20, Math.max(1, qty + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}>
          <Press onPress={() => { setQty(Math.max(1, qty - 1)) }} disabled={qty <= 1} accessibilityLabel="One fewer" style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface }}>
            <Minus size={18} color={qty <= 1 ? c['ink-faint'] : c.ink} />
          </Press>
          <T v="title" tabular style={{ minWidth: 40, textAlign: 'center' }}>{qty}</T>
          <Press onPress={() => { setQty(Math.min(20, qty + 1)) }} disabled={qty >= 20} accessibilityLabel="One more" style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface }}>
            <Plus size={18} color={c.ink} />
          </Press>
        </View>
      </View>

      <Input value={note} onChangeText={setNote} placeholder="Note for the kitchen, like less oil" accessibilityLabel="Note for the kitchen" />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 56 }}>
        <View style={{ flex: 1 }}>
          <T v="bodySM">Save for all future orders</T>
          <T v="caption" c="ink-muted">Opens with these choices next time</T>
        </View>
        <Switch label="Save for all future orders" value={keep} onChange={setKeep} />
      </View>
    </Sheet>
  )
}

function Pill({ children, icon }: { children: React.ReactNode; icon?: React.ReactNode }) {
  const { c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: c['surface-2'] }}>
      {icon}
      {typeof children === 'string' ? <T v="caption" tabular>{children}</T> : children}
    </View>
  )
}
