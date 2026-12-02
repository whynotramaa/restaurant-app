import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { Download, ScrollText } from '@/components/icons'
import { fmtDateTime, roleLabel } from '@resto/core'
import { ActionTag, Button, Empty, Field, Input, ListCard, Screen, SearchInput, Select, T } from '@/components'
import { useMe } from '@/lib/session'
import { shareCsv } from '@/views/admin/csv'

const GROUPS: Record<string, string> = { void: 'Voids', discount: 'Discounts', refund: 'Refunds', bill: 'Bills', payment: 'Payments', shift: 'Cash shifts', clearance: 'Clearance', approval: 'Approvals', person: 'People', menu: 'Menu', stock: 'Stock', po: 'Purchasing', payable: 'To pay', receivable: 'To collect', table: 'Floor', order: 'Orders', settings: 'Settings', guest: 'Guests', session: 'Sign-ins' }
const PAGE = 50

export default function Audit() {
  const { s, owner, person } = useMe()
  const selfName = person?.name
  const [q, setQ] = useState('')
  const [who, setWho] = useState('all')
  const [group, setGroup] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [shown, setShown] = useState(PAGE)
  const actors = [...new Set(s.events.map((e) => e.actor))]

  const list = useMemo(
    () =>
      s.events.filter((e) => {
        if (!owner && e.actor !== selfName) return false
        if (who !== 'all' && e.actor !== who) return false
        const g = e.action.split('.')[0]
        if (group !== 'all' && !(g === group || e.action.includes(group))) return false
        if (from && e.at.slice(0, 10) < from) return false
        if (to && e.at.slice(0, 10) > to) return false
        return !q || `${e.target} ${e.detail ?? ''} ${e.reason ?? ''} ${e.action}`.toLowerCase().includes(q.toLowerCase())
      }),
    [s.events, owner, selfName, who, group, from, to, q],
  )

  const roleText = (r: string) => (r === 'system' ? 'System' : roleLabel(r as Parameters<typeof roleLabel>[0]))

  return (
    <Screen
      back="More"
      title="Audit log"
      sub={owner ? 'Every sensitive action at Puzzles: who did it, on which device, when and why. Entries can never be edited or removed.' : 'Your own actions. The owner sees everyone’s.'}
    >
      {owner ? (
        <Button
          label="Export CSV"
          icon={(p) => <Download {...p} />}
          block
          onPress={() => shareCsv('puzzles-audit.csv', [['When', 'Who', 'Role', 'Action', 'Target', 'Detail', 'Reason', 'Device'], ...list.map((e) => [e.at, e.actor, roleText(e.role), e.action, e.target, e.detail ?? '', e.reason ?? '', e.device])])}
        />
      ) : null}
      <SearchInput value={q} onChange={setQ} placeholder="Search the log" />
      {owner ? (
        <Field label="Person">
          <Select label="Person" value={who} onChange={setWho} options={[{ value: 'all', label: 'Everyone' }, ...actors.map((a) => ({ value: a, label: a }))]} />
        </Field>
      ) : null}
      <Field label="Action">
        <Select label="Action" value={group} onChange={setGroup} options={[{ value: 'all', label: 'Every action' }, ...Object.entries(GROUPS).map(([k, v]) => ({ value: k, label: v }))]} />
      </Field>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Field label="From date" help="YYYY-MM-DD">
            <Input value={from} onChangeText={setFrom} placeholder="2026-01-01" keyboardType="numbers-and-punctuation" maxLength={10} accessibilityLabel="From date" />
          </Field>
        </View>
        <View style={{ flex: 1 }}>
          <Field label="To date" help="YYYY-MM-DD">
            <Input value={to} onChangeText={setTo} placeholder="2026-12-31" keyboardType="numbers-and-punctuation" maxLength={10} accessibilityLabel="To date" />
          </Field>
        </View>
      </View>

      {list.length === 0 ? (
        <ListCard>
          <Empty icon={(p) => <ScrollText {...p} />} title="No entries match." body="Try a wider date range or clear the filters." />
        </ListCard>
      ) : (
        <ListCard>
          {list.slice(0, shown).map((e) => (
            <View key={e.id} style={{ gap: 6, paddingVertical: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <ActionTag action={e.action} />
                <T v="caption" c="ink-muted" tabular>{fmtDateTime(e.at)}</T>
              </View>
              <T v="bodySM">
                {e.target}
                {e.detail ? <T v="bodySM" c="ink-muted">{` · ${e.detail}`}</T> : null}
              </T>
              {e.reason ? <T v="bodyS" c="ink-muted">{`Reason: ${e.reason}`}</T> : null}
              <T v="caption" c="ink-muted">{`${e.actor} · ${roleText(e.role)} · ${e.device}`}</T>
            </View>
          ))}
          {list.length > shown ? <Button variant="ghost" label={`Show ${Math.min(PAGE, list.length - shown)} more of ${list.length - shown}`} onPress={() => setShown((n) => n + PAGE)} block /> : null}
        </ListCard>
      )}
    </Screen>
  )
}
