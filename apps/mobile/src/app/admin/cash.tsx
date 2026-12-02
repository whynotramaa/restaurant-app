import { useState } from 'react'
import { View } from 'react-native'
import { EyeOff, Lock, Wallet } from '@/components/icons'
import { fmtDateLong, fmtTime, isOwner, mins, money, openShift, symbolFor, toPaisa, useStore } from '@resto/core'
import { space } from '@resto/tokens'
import { Button, Card, Empty, Field, MoneyInput, Screen, Section, Status, T, toast } from '@/components'
import { useTheme } from '@/theme'
import { useTick } from '@/lib/hooks'
import { Item, KV, Split } from '@/views/admin/money/common'
import { CloseShift, type CloseResult } from '@/views/admin/money/cash-sheets'

export default function Cash() {
  useTick()
  const { c } = useTheme()
  const s = useStore()
  const owner = isOwner(s)
  const shift = s.shifts.find((x) => !x.closedAt)
  const closed = s.shifts.filter((x) => x.closedAt)
  const [float, setFloat] = useState('5000')
  const [closing, setClosing] = useState(false)
  const [result, setResult] = useState<CloseResult | null>(null)
  const cashBills = shift ? s.tabs.flatMap((t) => t.payments).filter((p) => p.method === 'cash' && p.at >= shift.openedAt) : []
  const diffTone = (d: number) => (d < 0 ? 'danger' : d > 0 ? 'accent-ink' : 'success')
  const diffText = (d: number) => (d === 0 ? 'Exact' : `${d > 0 ? '+' : ''}${money(s, d)}`)

  return (
    <Screen back="More" title="Cash shift" sub="Open with a float, count blind at close.">
      {result && (
        <Card title="Shift closed" sub={owner ? undefined : 'The owner has the count.'} action={<Button size="sm" variant="ghost" label="Done" accessibilityLabel="Dismiss the shift result" onPress={() => setResult(null)} />}>
          {owner && <KV label="Expected in drawer" value={money(s, result.expected)} />}
          <KV label="Counted" value={money(s, result.counted)} />
          {owner && <KV label="Difference" value={result.diff === 0 ? 'Exact' : `${result.diff < 0 ? 'Short ' : 'Over '}${money(s, Math.abs(result.diff))}`} tone={diffTone(result.diff)} />}
        </Card>
      )}

      {shift ? (
        <Card title="Shift open" sub={`Opened by ${shift.openedBy} at ${fmtTime(shift.openedAt)}, ${mins(shift.openedAt)} ago`} action={<Status token="success" live>Open</Status>}>
          <KV label="Opening float" value={money(s, shift.float)} />
          <KV label="Cash payments" value={String(cashBills.length)} />
          <KV
            label="Expected in drawer"
            value={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
                <EyeOff size={14} color={c['ink-muted']} />
                <T v="bodyS" c="ink-muted">Hidden until close</T>
              </View>
            }
          />
          <Button variant="primary" block icon={(p) => <Lock {...p} />} label="Count and close shift" onPress={() => setClosing(true)} />
        </Card>
      ) : (
        <Card title="No shift open" sub="Cash payments are blocked until a shift is open.">
          <Field label="Opening float" help="Count the notes and coins in the drawer now.">
            <MoneyInput value={float} onChange={setFloat} symbol={symbolFor(s)} label="Opening float" />
          </Field>
          <Button
            variant="primary"
            block
            icon={(p) => <Wallet {...p} />}
            label="Open shift"
            disabled={toPaisa(float || 0) <= 0}
            onPress={() => {
              openShift(toPaisa(float))
              toast(`Shift opened with ${money(s, toPaisa(float))}.`)
            }}
          />
        </Card>
      )}

      <Section title="Past shifts">
        <T v="bodyS" c="ink-muted">{owner ? 'Differences show against the expected count' : 'Your counts. The owner sees the differences.'}</T>
        <Card>
          {closed.length === 0 ? (
            <Empty title="No closed shifts yet." />
          ) : (
            closed.map((x, i) => {
              const d = (x.counted ?? 0) - (x.expected ?? 0)
              return (
                <Item key={x.id} last={i === closed.length - 1}>
                  <Split
                    left={
                      <>
                        <T v="bodySM">{fmtDateLong(x.openedAt)}</T>
                        <T v="caption" c="ink-muted">
                          {fmtTime(x.openedAt)} to {fmtTime(x.closedAt!)} · {x.closedBy}
                          {x.note ? ` · ${x.note}` : ''}
                        </T>
                      </>
                    }
                    right={
                      <View style={{ alignItems: 'flex-end', gap: 2 }}>
                        <T v="numeric" tabular>{money(s, x.counted ?? 0)}</T>
                        {owner && <T v="caption" c={diffTone(d)} tabular>{diffText(d)}</T>}
                      </View>
                    }
                  />
                </Item>
              )
            })
          )}
        </Card>
      </Section>

      <CloseShift open={closing} onClose={() => setClosing(false)} onDone={setResult} />
    </Screen>
  )
}
