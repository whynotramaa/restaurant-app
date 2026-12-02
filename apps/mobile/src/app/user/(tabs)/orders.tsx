import { View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { router } from 'expo-router'
import { BellRing, GlassWater, Receipt } from '@/components/icons'
import { activeOrders, fmtTime, guestAsk, tabTotals, type GuestRequestKind, type LineState, type Tab } from '@resto/core'
import { radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Empty, Food, Press, Section, Status, T, toast } from '@/components'
import { useUser } from '@/lib/session'
import { useMoney } from '@/lib/money'
import { useTick } from '@/lib/hooks'
import { UserScreen } from '@/views/user/head'
import { Ring } from '@/views/user/kit'

const WORD: Record<LineState, [string, string]> = { held: ['On hold', 'status-reserved'], sent: ['Sent', 'status-seated'], preparing: ['Cooking', 'status-ordered'], ready: ['Ready', 'success'], served: ['Served', 'status-free'], voided: ['Cancelled', 'danger'] }
const STAGES: LineState[] = ['sent', 'preparing', 'ready', 'served']
const STAGE_LABEL = ['Sent', 'Cooking', 'Ready', 'Served']
const ASK: { kind: GuestRequestKind; label: string; icon: typeof BellRing }[] = [
  { kind: 'waiter', label: 'Waiter', icon: BellRing },
  { kind: 'water', label: 'Water', icon: GlassWater },
  { kind: 'bill', label: 'Bill', icon: Receipt },
]
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function BillCard({ bill, total }: { bill: Tab; total: number }) {
  const { c } = useTheme()
  const { m } = useMoney()
  const d = new Date(bill.closedAt ?? bill.openedAt)
  const names = [...new Set(bill.lines.filter((l) => l.state !== 'voided').map((l) => l.name))]
  const where = bill.tableLabel ? `Table ${bill.tableLabel}` : bill.channel === 'takeaway' ? 'Pickup' : 'Counter'
  const when = `${DAY[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}`
  return (
    <Press onPress={() => router.push(`/user/bill/${bill.id}`)} scale={0.98} accessibilityLabel={`Bill ${bill.billNo}, ${when}, ${names.join(', ')}, ${m(total)}`} style={{ flexDirection: 'row', borderRadius: radius.lg, backgroundColor: c.surface, minHeight: 104 }}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingLeft: 10 }}>
        <View style={{ flexDirection: 'row', width: 96, height: 72, alignItems: 'center' }}>
          {names.slice(0, 3).map((n, k) => (
            <View key={n} style={{ position: 'absolute', left: k * 18, top: k === 1 ? 0 : 8, zIndex: 3 - k }}>
              <Food name={n} size={k ? 54 : 64} />
            </View>
          ))}
        </View>
        <View style={{ flex: 1, gap: 2, paddingRight: 12 }}>
          <T v="caption" c="ink-muted" numberOfLines={1}>{when} · {where}</T>
          <T v="bodySM" numberOfLines={1}>{names[0] ?? 'Bill'}</T>
          <T v="caption" c="ink-muted" numberOfLines={1}>{names.length > 1 ? `and ${names.length - 1} more` : `#${bill.billNo}`}</T>
        </View>
      </View>
      <View style={{ width: 18, alignItems: 'center' }}>
        <View style={{ position: 'absolute', top: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: c.canvas }} />
        <View style={{ flex: 1, marginVertical: 14, borderLeftWidth: 1.5, borderStyle: 'dashed', borderColor: c['line-strong'] }} />
        <View style={{ position: 'absolute', bottom: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: c.canvas }} />
      </View>
      <View style={{ width: 104, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 8 }}>
        <T v="title" tabular numberOfLines={1} adjustsFontSizeToFit>{m(total)}</T>
        <T v="caption" c={bill.pointsPosted ? 'accent-ink' : 'ink-faint'} tabular>{bill.pointsPosted ? `+${bill.pointsPosted} pts` : `#${bill.billNo}`}</T>
      </View>
    </Press>
  )
}

export default function UserOrders() {
  const { s, user } = useUser()
  useTick(15_000)
  if (!user) return null
  const live = activeOrders(s, user)
  const bills = user.bills.filter((b) => b.kind === 'bill')
  return (
    <UserScreen title="Orders">
      {live.map((o) => <LiveOrder key={o.id} tab={o} />)}
      <Section title="Bills">
        {bills.length ? (
          <View style={{ gap: 12 }}>
            {bills.map((b, i) => (
              <Animated.View key={b.id} entering={i < 6 ? FadeIn.delay(i * 30).duration(200) : undefined}>
                <BillCard bill={b} total={tabTotals(s, b).total} />
              </Animated.View>
            ))}
          </View>
        ) : (
          <Empty art="ticket" title="No bills yet" body="Every bill paid with your account lands here, ready to share or save." />
        )}
      </Section>
    </UserScreen>
  )
}

function LiveOrder({ tab }: { tab: Tab }) {
  const { s } = useUser()
  const { c } = useTheme()
  const { m } = useMoney()
  const t = tabTotals(s, tab)
  const table = s.tables.find((x) => x.id === tab.tableId)
  const asked = table?.request && !table.request.acked ? table.request.kind : undefined
  const lines = tab.lines.filter((l) => l.state !== 'voided')
  const stage = lines.length ? Math.min(...lines.map((l) => Math.max(0, STAGES.indexOf(l.state)))) : 0
  const done = lines.filter((l) => l.state === 'ready' || l.state === 'served').length
  return (
    <View style={{ borderRadius: radius.lg, backgroundColor: c.surface, padding: 20, gap: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Ring value={lines.length ? done / lines.length : 0} size={84} stroke={8}>
          <T v="title" tabular>{done}/{lines.length}</T>
        </Ring>
        <View style={{ flex: 1, gap: 4 }}>
          <T v="title">{tab.pickupAt ? `Pickup #${tab.no}` : `Table ${tab.tableLabel}`}</T>
          <T v="bodyS" c="ink-muted">{tab.pickupAt ? `Collect at ${fmtTime(tab.pickupAt)}. Pay at the counter.` : `Running bill ${m(t.total)}`}</T>
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center' }} accessible accessibilityLabel={`Order is ${STAGE_LABEL[stage]?.toLowerCase()}`}>
        {STAGE_LABEL.map((label, i) => (
          <View key={label} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' }}>
              <View style={{ flex: 1, height: 3, backgroundColor: i === 0 ? 'transparent' : i <= stage ? c.accent : c['surface-3'] }} />
              <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: i <= stage ? c.accent : c['surface-3'] }} />
              <View style={{ flex: 1, height: 3, backgroundColor: i === STAGE_LABEL.length - 1 ? 'transparent' : i < stage ? c.accent : c['surface-3'] }} />
            </View>
            <T v="caption" c={i === stage ? 'ink' : 'ink-muted'}>{label}</T>
          </View>
        ))}
      </View>

      <View style={{ gap: 2 }}>
        {tab.lines.map((l) => (
          <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40 }}>
            <T v="bodyS" style={{ flex: 1 }} strike={l.state === 'voided'}>{l.qty} × {l.name}</T>
            <Status size="sm" token={WORD[l.state][1]} live={l.state === 'preparing'}>{WORD[l.state][0]}</Status>
          </View>
        ))}
      </View>

      {!tab.pickupAt && table ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
          {ASK.map((a) => {
            const on = asked === a.kind
            return (
              <Press
                key={a.kind}
                scale={0.95}
                accessibilityLabel={on ? `${a.label}, on the way` : `Ask for ${a.label.toLowerCase()}`}
                onPress={() => {
                  guestAsk(table.id, a.kind)
                  toast(a.kind === 'bill' ? 'Your server is bringing the bill.' : 'Your server is on the way.')
                }}
                style={{ alignItems: 'center', gap: 8 }}
              >
                <View style={{ width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accent : c['surface-2'] }}>
                  <a.icon size={24} color={on ? c['on-accent'] : c.ink} />
                </View>
                <T v="caption" c={on ? 'accent-ink' : 'ink-muted'}>{on ? 'On the way' : a.label}</T>
              </Press>
            )
          })}
        </View>
      ) : null}
    </View>
  )
}
