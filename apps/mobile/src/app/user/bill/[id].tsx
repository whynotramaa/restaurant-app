import { useRef, useState, type ComponentRef } from 'react'
import { Image, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { captureRef } from 'react-native-view-shot'
import * as Sharing from 'expo-sharing'
import { Share2, Star } from '@/components/icons'
import { creditNotesFor, fmtDateTime, leaveFeedback, methodLabel, tabTotals, type Tab } from '@resto/core'
import Svg, { Path } from 'react-native-svg'
import { radius } from '@resto/tokens'
import { ThemeScope, useTheme } from '@/theme'
import { BrandMark, Button, Card, Empty, Field, Food, Input, Perforation as Perf, Press, Screen, T, toast } from '@/components'
import { useUser } from '@/lib/session'
import { useMoney } from '@/lib/money'
import { useLayout } from '@/lib/hooks'
const grain = require('../../../../assets/images/grain.png')

export default function BillDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { user } = useUser()
  const { c } = useTheme()
  const { width, gutter } = useLayout()
  const shot = useRef<ComponentRef<typeof View>>(null)
  const bill = user?.bills.find((b) => b.id === id)
  if (!user || !bill) return <Screen back title="Bill"><Empty art="ticket" title="This bill is not on your account" /></Screen>
  const notes = creditNotesFor(user, bill.billNo)

  const share = async () => {
    try {
      const uri = await captureRef(shot, { format: 'png', quality: 1, result: 'tmpfile' })
      if (!(await Sharing.isAvailableAsync())) return toast('Sharing is not available on this device.', { tone: 'danger' })
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: `Bill ${bill.billNo}`, UTI: 'public.png' })
    } catch {
      toast('The image could not be made. Try again.', { tone: 'danger' })
    }
  }

  return (
    <Screen back title={`Bill #${bill.billNo}`} sub={fmtDateTime(bill.closedAt ?? bill.openedAt)} footer={<Button block variant="primary" label="Share or save image" icon={(p) => <Share2 {...p} />} onPress={share} />}>
      <View ref={shot} collapsable={false}>
        <ThemeScope name="daylight">
          <Receipt bill={bill} notes={notes} hole={c.canvas} width={width - gutter * 2} />
        </ThemeScope>
      </View>
      {bill.billNo && !user.rated.includes(bill.billNo) ? <Rate bill={bill} /> : <T v="caption" c="ink-muted" align="center">Thanks for rating this visit.</T>}
    </Screen>
  )
}

function Zigzag({ width, color, flip }: { width: number; color: string; flip?: boolean }) {
  const n = Math.max(8, Math.round(width / 14))
  const w = width / n
  const d = `M0,${flip ? 0 : 8} ` + Array.from({ length: n }, (_, i) => `L${i * w + w / 2},${flip ? 8 : 0} L${(i + 1) * w},${flip ? 0 : 8}`).join(' ') + (flip ? ` L${width},0 Z` : ` L${width},8 Z`)
  return (
    <Svg width={width} height={8} style={{ marginTop: flip ? -1 : 0, marginBottom: flip ? 0 : -1 }}>
      <Path d={d} fill={color} />
    </Svg>
  )
}

function Perforation({ hole }: { hole: string }) {
  const { c } = useTheme()
  return (
    <View style={{ marginHorizontal: -24 }}>
      <Perf hole={hole} line={c['line-strong']} />
    </View>
  )
}

function Stamp() {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', right: 18, top: 110, transform: [{ rotate: '-14deg' }], opacity: 0.85 }}>
      <View style={{ paddingHorizontal: 14, paddingVertical: 4, borderWidth: 2.5, borderColor: '#1f8a5b', borderRadius: 8 }}>
        <View style={{ position: 'absolute', top: 3, left: 3, right: 3, bottom: 3, borderWidth: 1, borderColor: '#1f8a5b', borderRadius: 5 }} />
        <T v="titleL" color="#1f8a5b" style={{ fontSize: 26, lineHeight: 32, letterSpacing: 3 }}>PAID</T>
      </View>
    </View>
  )
}

function Barcode({ value }: { value: string }) {
  const { c } = useTheme()
  const bars = (value + value.split('').reverse().join('') + value).split('').flatMap((d) => [1 + (Number(d) % 3), 1 + ((Number(d) * 7) % 2)])
  return (
    <View style={{ flexDirection: 'row', alignItems: 'stretch', justifyContent: 'center', height: 44, gap: 2 }} accessibilityElementsHidden importantForAccessibility="no">
      {bars.map((w, i) => <View key={i} style={{ width: w, backgroundColor: i % 2 ? 'transparent' : c.ink }} />)}
    </View>
  )
}

function Receipt({ bill, notes, hole, width }: { bill: Tab; notes: Tab[]; hole: string; width: number }) {
  const { s } = useUser()
  const { c } = useTheme()
  const { m } = useMoney()
  const t = tabTotals(s, bill)
  const line = (label: string, value: string) => (
    <View key={label} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 3 }}>
      <T v="bodyS" c="ink-muted">{label}</T>
      <T v="bodyS" tabular>{value}</T>
    </View>
  )
  const lines = bill.lines.filter((l) => l.state !== 'voided')
  return (
    <View>
      <Zigzag width={width} color={c.surface} />
      <View style={{ backgroundColor: c.surface, paddingHorizontal: 24, paddingVertical: 20, gap: 16 }}>
        <Image source={grain} resizeMode="repeat" pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0.18, mixBlendMode: 'multiply' }} />
        <View style={{ height: 6, marginHorizontal: -24, marginTop: -20, marginBottom: 4, backgroundColor: c.accent }} />
        {bill.status === 'paid' ? <Stamp /> : null}
        <View style={{ alignItems: 'center', gap: 6 }}>
          <BrandMark name={s.settings.restaurant} size={36} />
          <T v="displayM" align="center" style={{ letterSpacing: -1.2 }}>{s.settings.restaurant.toLowerCase()}</T>
          <T v="caption" c="ink-muted" align="center">{s.settings.address}</T>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <View>
            <T v="label" c="ink-faint">Bill</T>
            <T v="bodySM" tabular>#{bill.billNo}</T>
          </View>
          <View style={{ alignItems: 'center' }}>
            <T v="label" c="ink-faint">{bill.tableLabel ? 'Table' : 'Order'}</T>
            <T v="bodySM">{bill.tableLabel ?? (bill.channel === 'takeaway' ? 'Pickup' : 'Counter')}</T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T v="label" c="ink-faint">Paid</T>
            <T v="bodySM" tabular>{fmtDateTime(bill.closedAt ?? bill.openedAt)}</T>
          </View>
        </View>
        <Perforation hole={hole} />
        <View style={{ gap: 12 }}>
          {lines.map((l) => (
            <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Food name={l.name} size={44} />
              <View style={{ flex: 1 }}>
                <T v="bodySM" numberOfLines={1}>{l.name}</T>
                <T v="caption" c="ink-muted" numberOfLines={1} tabular>{l.qty} × {m(l.price)}{l.mods ? ` · ${l.mods}` : ''}</T>
              </View>
              <T v="bodySM" tabular>{m(l.price * l.qty)}</T>
            </View>
          ))}
        </View>
        <Perforation hole={hole} />
        <View>
          {line('Subtotal', m(t.subtotal))}
          {t.discount ? line(`Discount${bill.discount ? `, ${bill.discount.reason}` : ''}`, `−${m(t.discount)}`) : null}
          {t.serviceCharge ? line('Service charge', m(t.serviceCharge)) : null}
          {t.tax ? line('Tax', m(t.tax)) : null}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: 10 }}>
            <T v="cardTitle">Total</T>
            <T v="displayL" tabular>{m(t.total)}</T>
          </View>
          {bill.payments.map((p, i) => <View key={i}>{line(`Paid by ${methodLabel(p.method).toLowerCase()}`, m(p.amount))}</View>)}
        </View>
        {notes.map((n) => (
          <View key={n.id} style={{ padding: 12, borderRadius: radius.sm, backgroundColor: c['danger-soft'] }}>
            <T v="bodySM">Credit note #{n.billNo}</T>
            <T v="caption" c="ink-muted">{n.lines[0]?.name} · {m(Math.abs(tabTotals(s, n).total))} refunded</T>
          </View>
        ))}
        <Perforation hole={hole} />
        <View style={{ alignItems: 'center', gap: 10 }}>
          {bill.pointsPosted ? <T v="bodySM" c="accent-ink" align="center">+{bill.pointsPosted} points earned</T> : null}
          <Barcode value={String(bill.billNo ?? bill.no)} />
          <T v="headlineS" align="center" style={{ transform: [{ rotate: '-2deg' }] }}>Thank you, come again.</T>
          <T v="caption" c="ink-faint" align="center">Keep this receipt for returns and points.</T>
        </View>
      </View>
      <Zigzag width={width} color={c.surface} flip />
    </View>
  )
}

function Stars({ value, onChange, size = 32, label }: { value: number; onChange: (v: number) => void; size?: number; label: string }) {
  const { c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', gap: 4 }} accessibilityLabel={`${label}, ${value} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Press key={n} onPress={() => onChange(n)} accessibilityLabel={`${n} ${n === 1 ? 'star' : 'stars'} for ${label}`} style={{ width: size + 8, height: size + 8, alignItems: 'center', justifyContent: 'center' }}>
          <Star size={size} color={n <= value ? c['pop-butter'] : c['line-strong']} fill={n <= value ? c['pop-butter'] : 'transparent'} />
        </Press>
      ))}
    </View>
  )
}

function Rate({ bill }: { bill: Tab }) {
  const [rating, setRating] = useState(0)
  const [dishes, setDishes] = useState<Record<string, number>>({})
  const [comment, setComment] = useState('')
  const items = [...new Map(bill.lines.filter((l) => l.state !== 'voided' && l.itemId).map((l) => [l.itemId, l.name])).entries()]
  return (
    <Card title="How was this visit?" sub="The owner reads every rating.">
      <View style={{ gap: 16, marginTop: 12 }}>
        <Stars label="Overall" value={rating} onChange={setRating} />
        {items.map(([id, name]) => (
          <View key={id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <T v="bodyS" style={{ flex: 1 }}>{name}</T>
            <Stars label={name} size={18} value={dishes[id] ?? 0} onChange={(v) => setDishes((d) => ({ ...d, [id]: v }))} />
          </View>
        ))}
        <Field label="Anything to add">
          <Input value={comment} onChangeText={setComment} multiline placeholder="What did you love, or what should we fix?" accessibilityLabel="Comment" />
        </Field>
        <Button
          variant="primary"
          label="Send rating"
          disabled={!rating}
          onPress={() => {
            leaveFeedback({ rating, comment: comment.trim(), table: bill.tableLabel, billNo: bill.billNo, dishes })
            toast('Thanks. Your rating went to the owner.')
          }}
        />
      </View>
    </Card>
  )
}
