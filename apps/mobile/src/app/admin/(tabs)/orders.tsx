import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { Plus, SlidersHorizontal, X } from '@/components/icons'
import { channelLabel, useStore } from '@resto/core'
import type { Channel } from '@resto/core'
import { AdminActions, Fab } from '@/components/admin'
import { Card, Chip, Empty, Row, Screen, SearchInput, Sheet, T } from '@/components'
import { useTheme } from '@/theme'
import { useLayout, useTick } from '@/lib/hooks'
import { OrderCard } from '@/views/admin/orders/order-card'
import { Requests } from '@/views/admin/orders/requests'
import { stage, type Stage } from '@/views/admin/orders/shared'

type View_ = 'all' | Stage | 'requests'
const VIEWS: { value: View_; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'new', label: 'New' },
  { value: 'cooking', label: 'Cooking' },
  { value: 'ready', label: 'Ready' },
  { value: 'served', label: 'Served' },
  { value: 'requests', label: 'Requests' },
]
const CHANNELS = ['dine_in', 'takeaway', 'counter', 'phone'] as const

export default function Orders() {
  useTick()
  const s = useStore()
  const { c } = useTheme()
  const { gutter } = useLayout()
  const [view, setView] = useState<View_>('all')
  const [channel, setChannel] = useState<'all' | Channel>('all')
  const [q, setQ] = useState('')
  const [filters, setFilters] = useState(false)
  const needle = q.trim().toLowerCase()
  const open = s.tabs.filter((t) => t.kind === 'bill' && t.status !== 'paid' && t.status !== 'voided' && t.lines.length > 0 && (channel === 'all' || t.channel === channel))
  const found = needle ? open.filter((t) => [t.tableLabel ? `table ${t.tableLabel}` : '', `#${t.no}`, String(t.no), t.name ?? '', ...t.lines.map((l) => l.name)].some((x) => x.toLowerCase().includes(needle))) : open
  const list = found.filter((t) => view === 'all' || view === 'requests' || stage(t) === view).sort((a, b) => a.openedAt.localeCompare(b.openedAt))
  const requests = s.tables.filter((t) => t.request).length
  const count = (v: View_) => (v === 'requests' ? requests : v === 'all' ? found.length : found.filter((t) => stage(t) === v).length)
  const at = VIEWS.findIndex((x) => x.value === view)
  const move = (d: number) => {
    const n = VIEWS[at + d]
    if (n) setView(n.value)
  }

  return (
    <Screen title="Orders" actions={<AdminActions />} fab={<Fab label="New order" icon={Plus} onPress={() => router.push('/admin/order-new')} />} swipe={{ prev: () => move(-1), next: () => move(1) }}>
      {view !== 'requests' ? <SearchInput value={q} onChange={setQ} placeholder="Search table, order number or dish" /> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -gutter, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: gutter }}>
        {VIEWS.map((v) => (
          <Chip key={v.value} radio label={v.label} count={count(v.value)} selected={view === v.value} onPress={() => setView(v.value)} />
        ))}
        <View style={{ width: 1, marginHorizontal: 4, backgroundColor: c.line }} />
        <Chip
          label={channel === 'all' ? 'Channel' : channelLabel(channel)}
          selected={channel !== 'all'}
          icon={channel === 'all' ? <SlidersHorizontal size={16} color={c.ink} /> : <X size={16} color={c.canvas} />}
          onPress={() => (channel === 'all' ? setFilters(true) : setChannel('all'))}
        />
      </ScrollView>
      {view === 'requests' ? (
        <Requests />
      ) : open.length === 0 ? (
        <Card>
          <Empty art="ticket" title="No open orders." body="Orders from guest phones and from New order land here and move along as the kitchen works." />
        </Card>
      ) : list.length === 0 ? (
        <Card>
          <Empty title={needle ? `Nothing matches “${q.trim()}”.` : 'Nothing in this stage.'} body={needle ? 'Try a table number, an order number or a dish.' : 'Swipe or pick another stage above.'} />
        </Card>
      ) : (
        <View style={{ gap: 12 }}>
          {list.map((t) => <OrderCard key={t.id} t={t} />)}
        </View>
      )}
      <Sheet open={filters} onClose={() => setFilters(false)} title="Channel">
        <View>
          {(['all', ...CHANNELS] as const).map((ch, i, a) => (
            <Row
              key={ch}
              title={ch === 'all' ? 'All channels' : channelLabel(ch)}
              right={channel === ch ? <T v="bodySM" c="accent-ink">Selected</T> : undefined}
              chevron={false}
              last={i === a.length - 1}
              onPress={() => {
                setChannel(ch)
                setFilters(false)
              }}
            />
          ))}
        </View>
      </Sheet>
    </Screen>
  )
}
