import { useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { router, type Href } from 'expo-router'
import { BanknoteArrowUp, Bell, ClipboardList, ConciergeBell, CookingPot, GlassWater, Lock, Plus, ReceiptText, Truck } from '@/components/icons'
import { radius } from '@resto/tokens'
import { useStore } from '@resto/core'
import { IconButton, Press } from './controls'
import { T } from './text'
import { mix } from '@/lib/hooks'
import { Sheet } from './overlay'
import { Row, Screen } from './screen'
import { Card, Empty } from './display'
import { useTheme, type ColorToken } from '@/theme'

type Ico = (p: { size?: number; color?: string; strokeWidth?: number }) => ReactNode

export const QUICK: { href: Href; label: string; sub: string; icon: Ico; tone: ColorToken }[] = [
  { href: '/admin/order-new', label: 'New order', sub: 'Counter, takeaway or phone', icon: ClipboardList, tone: 'accent' },
  { href: '/admin/payables?new=1', label: 'Bill to pay', sub: 'Rent, utilities, a supplier', icon: BanknoteArrowUp, tone: 'pop-butter' },
  { href: '/admin/menu?new=1', label: 'Menu item', sub: 'Add a dish or drink', icon: CookingPot, tone: 'pop-mint' },
  { href: '/admin/purchasing?new=1', label: 'Purchase order', sub: 'Order stock from a supplier', icon: Truck, tone: 'pop-sky' },
]

export const REQUEST: Record<'water' | 'waiter' | 'bill', { icon: Ico; tone: ColorToken; ask: string }> = {
  water: { icon: GlassWater, tone: 'pop-sky', ask: 'water' },
  waiter: { icon: ConciergeBell, tone: 'pop-butter', ask: 'a waiter' },
  bill: { icon: ReceiptText, tone: 'accent', ask: 'the bill' },
}

export function IconTile({ icon: I, tone = 'accent', size = 36 }: { icon: Ico; tone?: ColorToken; size?: number }) {
  const { c } = useTheme()
  const col = c[tone] as string
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: mix(col, c.surface, 0.16), alignItems: 'center', justifyContent: 'center' }}>
      <I size={size * 0.52} color={mix(col, c.ink, 0.85)} strokeWidth={2} />
    </View>
  )
}

export function AdminActions() {
  const unread = useStore((s) => s.notices.filter((n) => !n.read).length)
  return <IconButton label="Notifications" badge={unread} icon={(p) => <Bell {...p} />} onPress={() => router.push('/admin/notices')} />
}

export function Fab({ label, icon: I, onPress }: { label: string; icon: Ico; onPress: () => void }) {
  const { c } = useTheme()
  return (
    <Press onPress={onPress} accessibilityLabel={label} style={{ position: 'absolute', right: 16, bottom: 16, height: 56, paddingLeft: 18, paddingRight: 22, borderRadius: radius.pill, backgroundColor: c.ink, flexDirection: 'row', alignItems: 'center', gap: 10, boxShadow: '0 8px 24px -8px rgba(0,0,0,0.35)' }}>
      <I size={22} color={c.canvas} strokeWidth={2.2} />
      <T v="button" color={c.canvas}>{label}</T>
    </Press>
  )
}

export function QuickFab() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Fab label="Quick add" icon={Plus} onPress={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title="Quick add">
        <View>
          {QUICK.map((q, i) => (
            <Row
              key={q.label}
              title={q.label}
              sub={q.sub}
              left={<IconTile icon={q.icon} tone={q.tone} size={40} />}
              last={i === QUICK.length - 1}
              onPress={() => {
                setOpen(false)
                router.push(q.href)
              }}
            />
          ))}
        </View>
      </Sheet>
    </>
  )
}

export function OwnerOnly({ title }: { title: string }) {
  return (
    <Screen title={title} back="More">
      <Card>
        <Empty icon={(p) => <Lock {...p} />} title={`Only the owner can open ${title.toLowerCase()}.`} body="Ask the owner if something here needs changing. Every change on this page is written to the audit log." />
      </Card>
    </Screen>
  )
}
