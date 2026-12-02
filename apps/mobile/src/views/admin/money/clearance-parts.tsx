import { useState } from 'react'
import { View } from 'react-native'
import { Check, Flag } from '@/components/icons'
import { addDeposit, methodLabel, money, setClearance, symbolFor, toPaisa, toRupees, useStore, type ClearanceLine } from '@resto/core'
import { space } from '@resto/tokens'
import { Button, Card, Field, Input, MoneyInput, Sheet, Status, T, toast } from '@/components'
import { useChanged } from '@/lib/hooks'
import { Actions, KV, Split } from './common'

const ST: Record<ClearanceLine['status'], [string, string]> = { pending: ['To check', 'pop-butter'], cleared: ['Cleared', 'success'], flagged: ['Flagged', 'danger'] }

export function MethodCard({ date, l, locked }: { date: string; l: ClearanceLine; locked: boolean }) {
  const s = useStore()
  const [actual, setActual] = useState('')
  const [flag, setFlag] = useState(false)
  const [note, setNote] = useState('')
  const fresh = useChanged(`${l.actual}|${l.recorded}`)
  if (fresh) setActual(l.actual !== undefined ? String(toRupees(l.actual)) : String(toRupees(l.recorded)))
  const diff = l.actual !== undefined ? l.actual - l.recorded : undefined
  const label = methodLabel(l.method)
  const editable = !locked && l.status === 'pending'
  return (
    <Card>
      <Split left={<T v="cardTitle">{label}</T>} right={<Status token={ST[l.status][1]}>{ST[l.status][0]}</Status>} />
      {l.note ? <T v="bodyS" c="ink-muted">{l.note}</T> : null}
      <KV label="Recorded" value={money(s, l.recorded)} />
      {editable ? (
        <Field label="Arrived">
          <MoneyInput value={actual} onChange={setActual} symbol={symbolFor(s)} label={`${label} arrived`} />
        </Field>
      ) : (
        <KV label="Arrived" value={l.actual !== undefined ? money(s, l.actual) : 'Not counted'} />
      )}
      {!editable && <KV label="Difference" value={diff === undefined ? 'Not counted' : diff === 0 ? 'None' : money(s, diff)} tone={diff && diff < 0 ? 'danger' : diff ? 'accent-ink' : 'ink'} />}
      {editable && (
        <Actions>
          <Button
            size="sm"
            icon={(p) => <Check {...p} />}
            label="Clear"
            accessibilityLabel={`Clear ${label}`}
            onPress={() => {
              const a = toPaisa(actual)
              if (a !== l.recorded) return setFlag(true)
              setClearance(date, l.method, a, false)
              toast(`${label} cleared.`)
            }}
          />
          <Button size="sm" variant="ghost" icon={(p) => <Flag {...p} />} label="Flag" accessibilityLabel={`Flag ${label}`} onPress={() => setFlag(true)} />
        </Actions>
      )}
      <Sheet
        open={flag}
        onClose={() => setFlag(false)}
        title={`Flag ${label.toLowerCase()}`}
        sub={`Recorded ${money(s, l.recorded)}, arrived ${money(s, toPaisa(actual))}. Say what happened so the owner can follow up.`}
        footer={
          <Button
            block
            variant="danger"
            label="Flag difference"
            disabled={!note.trim()}
            onPress={() => {
              setClearance(date, l.method, toPaisa(actual), true, note.trim())
              setFlag(false)
              toast(`${label} flagged for the owner.`)
            }}
          />
        }
      >
        <Field label="What happened">
          <Input value={note} onChangeText={setNote} placeholder="Bank settlement short, raised with the acquirer" autoFocus accessibilityLabel="What happened" />
        </Field>
      </Sheet>
    </Card>
  )
}

export function DepositSheet({ open, onClose, date }: { open: boolean; onClose: () => void; date: string }) {
  const s = useStore()
  const [amount, setAmount] = useState('')
  const [bank, setBank] = useState('Nabil Bank, Jhamsikhel')
  const [ref, setRef] = useState('')
  const fresh = useChanged(open)
  if (fresh) {
    if (open) {
      setAmount('')
      setRef('')
    }
  }
  const amt = toPaisa(amount || 0)
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Record a bank deposit"
      footer={
        <Button
          block
          variant="primary"
          label="Record deposit"
          disabled={!(amt > 0 && ref.trim() && bank.trim())}
          onPress={() => {
            addDeposit(date, amt, bank.trim(), ref.trim())
            toast(`Deposit of ${money(s, amt)} recorded.`)
            onClose()
          }}
        />
      }
    >
      <View style={{ gap: space[5] }}>
        <Field label="Amount">
          <MoneyInput value={amount} onChange={setAmount} symbol={symbolFor(s)} autoFocus label="Amount" />
        </Field>
        <Field label="Slip number">
          <Input value={ref} onChangeText={setRef} accessibilityLabel="Slip number" />
        </Field>
        <Field label="Bank and branch">
          <Input value={bank} onChangeText={setBank} accessibilityLabel="Bank and branch" />
        </Field>
      </View>
    </Sheet>
  )
}
