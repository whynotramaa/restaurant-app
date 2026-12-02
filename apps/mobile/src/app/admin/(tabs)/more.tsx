import { useState } from 'react'
import { View } from 'react-native'
import { router, type Href } from 'expo-router'
import { BanknoteArrowDown, BanknoteArrowUp, Boxes, CalendarDays, ChartNoAxesCombined, CookingPot, Gem, History, Landmark, Lock, MessageCircleHeart, Moon, PartyPopper, Settings, ShieldCheck, Sun, TicketPercent, Truck, UsersRound, Wallet } from '@/components/icons'
import { dueStatus, lowStock, paidOf, roleLabel, useStore, type State } from '@resto/core'
import { radius } from '@resto/tokens'
import { useTheme, type ColorToken } from '@/theme'
import { Avatar, ListCard, Row, Screen, Section, Switch, T } from '@/components'
import { AccountSheet } from '@/components/account'
import { AdminActions, IconTile } from '@/components/admin'
import { useMe } from '@/lib/session'
type Icon = typeof Wallet
type Item = { href: string; label: string; icon: Icon; tone: ColorToken; owner?: boolean; danger?: boolean; count?: (s: State) => number }

const GROUPS: { label: string; items: Item[] }[] = [
  {
    label: 'Service',
    items: [
      { href: '/admin/approvals', label: 'Approvals', icon: ShieldCheck, tone: 'accent', count: (s) => s.approvals.filter((a) => a.status === 'pending').length },
      { href: '/admin/bookings', label: 'Bookings', icon: CalendarDays, tone: 'pop-sky' },
    ],
  },
  {
    label: 'Money',
    items: [
      { href: '/admin/cash', label: 'Cash shift', icon: Wallet, tone: 'pop-mint' },
      { href: '/admin/clearance', label: 'Close the day', icon: Landmark, tone: 'pop-sky' },
      { href: '/admin/payables', label: 'To pay', icon: BanknoteArrowUp, tone: 'pop-butter', danger: true, count: (s) => s.payables.filter((p) => dueStatus(p.amount, paidOf(p), p.dueAt) === 'overdue').length },
      { href: '/admin/receivables', label: 'To collect', icon: BanknoteArrowDown, tone: 'pop-mint' },
    ],
  },
  {
    label: 'Kitchen and stock',
    items: [
      { href: '/admin/menu', label: 'Menu', icon: CookingPot, tone: 'accent' },
      { href: '/admin/stock', label: 'Stock', icon: Boxes, tone: 'pop-butter', danger: true, count: (s) => lowStock(s).length },
      { href: '/admin/purchasing', label: 'Purchasing', icon: Truck, tone: 'pop-sky' },
    ],
  },
  {
    label: 'Guests',
    items: [
      { href: '/admin/reports', label: 'Reports', icon: ChartNoAxesCombined, tone: 'pop-sky' },
      { href: '/admin/guests', label: 'Guests and reviews', icon: MessageCircleHeart, tone: 'accent' },
      { href: '/admin/loyalty', label: 'Loyalty', icon: Gem, tone: 'pop-rose', owner: true },
      { href: '/admin/campaigns', label: 'Campaigns', icon: TicketPercent, tone: 'pop-butter' },
      { href: '/admin/events', label: 'Events', icon: PartyPopper, tone: 'pop-mint' },
    ],
  },
  {
    label: 'Admin',
    items: [
      { href: '/admin/people', label: 'People', icon: UsersRound, tone: 'pop-sky', owner: true },
      { href: '/admin/audit', label: 'Audit log', icon: History, tone: 'pop-butter' },
      { href: '/admin/settings', label: 'Settings', icon: Settings, tone: 'accent', owner: true },
    ],
  },
]

function Count({ n, danger }: { n: number; danger?: boolean }) {
  const { c } = useTheme()
  if (n <= 0) return null
  return (
    <View style={{ minWidth: 24, height: 24, paddingHorizontal: 8, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: danger ? c['danger-soft'] : c.accent }}>
      <T v="caption" tabular color={danger ? c.danger : c['on-accent']}>{n}</T>
    </View>
  )
}

export default function More() {
  const s = useStore()
  const { owner, person } = useMe()
  const { c, name, setName } = useTheme()
  const [account, setAccount] = useState(false)
  const go = (href: string) => router.push(href as Href)
  return (
    <Screen title="More" actions={<AdminActions />}>
      {person ? (
        <ListCard>
          <Row
            left={<Avatar name={person.name} size={44} />}
            title={<T v="title">{person.name}</T>}
            sub={person.roles.map(roleLabel).join(', ')}
            minHeight={72}
            last
            onPress={() => setAccount(true)}
            accessibilityLabel={`Account, ${person.name}`}
          />
        </ListCard>
      ) : null}
      <ListCard>
        <Row
          left={<IconTile icon={name === 'evening' ? Moon : Sun} tone="pop-butter" />}
          title="Dark mode"
          chevron={false}
          last
          right={<Switch label="Dark mode" value={name === 'evening'} onChange={(on) => setName(on ? 'evening' : 'daylight')} />}
        />
      </ListCard>
      {GROUPS.map((g) => (
        <Section key={g.label} title={g.label}>
          <ListCard>
            {g.items.map((it, i) => {
              const n = it.count?.(s) ?? 0
              return (
                <Row
                  key={it.href}
                  title={it.label}
                  left={<IconTile icon={it.icon} tone={it.tone} />}
                  right={
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      {it.owner && !owner ? <Lock size={14} color={c['ink-faint']} /> : null}
                      <Count n={n} danger={it.danger} />
                    </View>
                  }
                  accessibilityLabel={`${it.label}${n ? `, ${n}` : ''}${it.owner && !owner ? ', owner only' : ''}`}
                  last={i === g.items.length - 1}
                  onPress={() => go(it.href)}
                />
              )
            })}
          </ListCard>
        </Section>
      ))}
      <AccountSheet open={account} onClose={() => setAccount(false)} />
    </Screen>
  )
}
