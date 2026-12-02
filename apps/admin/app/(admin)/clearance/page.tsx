'use client'

import { useEffect, useState } from 'react'
import { Check, Flag, Plus, Lock, Landmark } from 'lucide-react'
import { useStore, money, todayClearance, setClearance, addDeposit, closeDay, methodLabel, symbolFor } from '@resto/core'
import { fmtDateLong, fmtDateTime, toPaisa, toRupees } from '@resto/core'
import { PageHead, Card, Button, Status, Empty, Dialog, Field, MoneyInput, ConfirmDialog, toast, tone } from '@/components/ui'
import type { Clearance, ClearanceLine } from '@resto/core'

const ST: Record<ClearanceLine['status'], [string, string]> = { pending: ['To check', tone.butter], cleared: ['Cleared', tone.success], flagged: ['Flagged', tone.danger] }

export default function ClearancePage() {
  const s = useStore()
  const today = todayClearance(s)
  const days: Clearance[] = [today, ...s.clearances.filter((c) => c.date !== today.date)].sort((a, b) => b.date.localeCompare(a.date))
  const [sel, setSel] = useState(days[1]?.closed === false ? days[1].date : today.date)
  const day = days.find((d) => d.date === sel) ?? today
  const [deposit, setDeposit] = useState(false)
  const [closing, setClosing] = useState(false)
  const pending = day.lines.some((l) => l.status === 'pending')

  return (
    <div className="a-page">
      <ConfirmDialog
        open={closing}
        onClose={() => setClosing(false)}
        title={`Close ${day.date === today.date ? 'today' : fmtDateLong(day.date)}?`}
        body="Bills from this day stop taking payments, and the owner gets the summary by email. A closed day cannot be reopened."
        confirm="Close the day"
        onConfirm={() => {
          closeDay(day.date)
          toast(`${fmtDateLong(day.date)} closed. The owner gets the summary by email.`)
        }}
      />
      <PageHead
        title="Daily clearance"
        sub="Match what each payment method recorded against what actually arrived: cash counted, card and QR settlements. Closing a day locks its bills."
        actions={
          !day.closed && (
            <Button variant="primary" icon={<Lock />} disabled={pending} onClick={() => setClosing(true)} title={pending ? 'Clear or flag every method first' : undefined}>
              Close {day.date === today.date ? 'today' : 'this day'}
            </Button>
          )
        }
      />
      <div className="a-grid" style={{ alignItems: 'start' }}>
        <div className="a-span-4">
          <Card title="Days" flush>
            <div className="a-list" role="listbox" aria-label="Days">
              {days.map((d) => {
                const flagged = d.lines.some((l) => l.status === 'flagged')
                const total = d.lines.reduce((a, l) => a + l.recorded, 0)
                return (
                  <button key={d.date} type="button" role="option" aria-selected={d.date === sel} className="a-list-row" onClick={() => setSel(d.date)} style={{ border: 0, width: '100%', textAlign: 'left', cursor: 'pointer', background: d.date === sel ? 'var(--surface-2)' : 'transparent', paddingLeft: 24, paddingRight: 24 }}>
                    <div className="a-cell-main a-grow">
                      <strong>{d.date === today.date ? 'Today' : fmtDateLong(d.date)}</strong>
                      <span className="a-num">{money(s, total)}</span>
                    </div>
                    {d.closed ? flagged ? <Status c={tone.danger}>Flagged</Status> : <Status c={tone.success}>Closed</Status> : <Status c={tone.butter}>Open</Status>}
                  </button>
                )
              })}
            </div>
          </Card>
        </div>
        <div className="a-span-8 a-stack">
          {day.closed && (
            <div className="a-banner">
              <Lock aria-hidden="true" />
              <span>
                Closed by {day.closedBy} on {day.closedAt ? fmtDateTime(day.closedAt) : ''}. Bills from this day can no longer take payments.
              </span>
            </div>
          )}
          <Card title={day.date === today.date ? 'Today' : fmtDateLong(day.date)} sub="Recorded is what the bills say. Arrived is what you counted or the bank settled." flush>
            <div className="a-table-wrap">
              <table className="a-table">
                <thead>
                  <tr>
                    <th>Method</th>
                    <th className="is-num">Recorded</th>
                    <th className="is-num">Arrived</th>
                    <th className="is-num">Difference</th>
                    <th>Status</th>
                    <th className="is-actions"><span className="a-sr">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {day.lines.map((l) => (
                    <MethodRow key={l.method} date={day.date} l={l} locked={day.closed} />
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Card title="Bank deposits" sub="Cash taken to the bank from this day" action={!day.closed && <Button size="xs" icon={<Plus />} onClick={() => setDeposit(true)}>Record deposit</Button>} flush>
            {day.deposits.length === 0 ? (
              <Empty icon={<Landmark />} title="No deposits recorded." body="Record each trip to the bank with its slip number." />
            ) : (
              <div className="a-list">
                {day.deposits.map((d) => (
                  <div key={d.id} className="a-list-row">
                    <div className="a-cell-main a-grow">
                      <strong>{d.bank}</strong>
                      <span>
                        Slip {d.ref} · {d.by} · {fmtDateTime(d.at)}
                      </span>
                    </div>
                    <span className="a-num a-strong">{money(s, d.amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
      <DepositDialog open={deposit} onClose={() => setDeposit(false)} date={day.date} />
    </div>
  )
}

function MethodRow({ date, l, locked }: { date: string; l: ClearanceLine; locked: boolean }) {
  const s = useStore()
  const [actual, setActual] = useState('')
  const [flag, setFlag] = useState(false)
  const [note, setNote] = useState('')
  useEffect(() => setActual(l.actual !== undefined ? String(toRupees(l.actual)) : String(toRupees(l.recorded))), [l.actual, l.recorded])
  const diff = l.actual !== undefined ? l.actual - l.recorded : undefined
  return (
    <tr>
      <td>
        <div className="a-cell-main">
          <strong>{methodLabel(l.method)}</strong>
          {l.note && <span>{l.note}</span>}
        </div>
      </td>
      <td className="is-num">{money(s, l.recorded)}</td>
      <td className="is-num" style={{ width: 180 }}>
        {locked || l.status !== 'pending' ? (
          l.actual !== undefined ? money(s, l.actual) : '—'
        ) : (
          <MoneyInput value={actual} onChange={setActual} symbol={symbolFor(s)} />
        )}
      </td>
      <td className={`is-num a-strong ${diff && diff < 0 ? 'a-danger' : diff ? 'a-accent' : ''}`}>{diff === undefined ? '—' : diff === 0 ? 'None' : money(s, diff)}</td>
      <td>
        <Status c={ST[l.status][1]}>{ST[l.status][0]}</Status>
      </td>
      <td className="is-actions">
        {!locked && l.status === 'pending' && (
          <>
            <Button size="xs" icon={<Check />} onClick={() => { const a = toPaisa(actual); if (a !== l.recorded) { setFlag(true); return } setClearance(date, l.method, a, false); toast(`${methodLabel(l.method)} cleared.`) }}>
              Clear
            </Button>
            <Button size="xs" variant="ghost" icon={<Flag />} aria-label={`Flag ${methodLabel(l.method)}`} onClick={() => setFlag(true)} />
          </>
        )}
        <Dialog
          open={flag}
          onClose={() => setFlag(false)}
          title={`Flag ${methodLabel(l.method).toLowerCase()}`}
          sub={`Recorded ${money(s, l.recorded)}, arrived ${money(s, toPaisa(actual))}. Say what happened so the owner can follow up.`}
          onSubmit={() => {
            setClearance(date, l.method, toPaisa(actual), true, note)
            setFlag(false)
            toast(`${methodLabel(l.method)} flagged for the owner.`)
          }}
          footer={
            <>
              <Button variant="ghost" onClick={() => setFlag(false)}>Cancel</Button>
              <Button type="submit" variant="danger" disabled={!note.trim()}>Flag difference</Button>
            </>
          }
        >
          <Field label="What happened" htmlFor={`note-${l.method}`}>
            <input id={`note-${l.method}`} className="a-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Bank settlement short, raised with the acquirer" autoFocus />
          </Field>
        </Dialog>
      </td>
    </tr>
  )
}

function DepositDialog({ open, onClose, date }: { open: boolean; onClose: () => void; date: string }) {
  const s = useStore()
  const [amount, setAmount] = useState('')
  const [bank, setBank] = useState('Nabil Bank, Jhamsikhel')
  const [ref, setRef] = useState('')
  useEffect(() => {
    if (open) {
      setAmount('')
      setRef('')
    }
  }, [open])
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Record a bank deposit"
      onSubmit={() => {
        addDeposit(date, toPaisa(amount), bank, ref)
        toast(`Deposit of ${money(s, toPaisa(amount))} recorded.`)
        onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">Record deposit</Button>
        </>
      }
    >
      <div className="a-form">
        <Field label="Amount" htmlFor="dep-amt">
          <MoneyInput id="dep-amt" value={amount} onChange={setAmount} symbol={symbolFor(s)} required autoFocus />
        </Field>
        <Field label="Slip number" htmlFor="dep-ref">
          <input id="dep-ref" className="a-input" value={ref} onChange={(e) => setRef(e.target.value)} required />
        </Field>
        <Field label="Bank and branch" htmlFor="dep-bank" full>
          <input id="dep-bank" className="a-input" value={bank} onChange={(e) => setBank(e.target.value)} required />
        </Field>
      </div>
    </Dialog>
  )
}
