'use client'

import { useEffect, useState } from 'react'
import { Plus, Mail, HandCoins, Hourglass, Users, CheckCheck } from 'lucide-react'
import { newId } from '@resto/domain'
import { useStore, money, paidOf, collect, remindCustomer, upsertCustomer, symbolFor, methodLabel } from '@resto/core'
import { fmtDate, daysFrom, since, toPaisa, toRupees } from '@resto/core'
import { PageHead, Button, Status, Empty, Dialog, Field, Tabs, MoneyInput, Stat, Avatar, toast, tone } from '@/components/ui'
import type { CreditCustomer, Receivable } from '@resto/core'

const age = (r: Receivable) => -daysFrom(r.issuedAt)
const ageTone = (d: number) => (d >= 60 ? tone.danger : d >= 30 ? tone.butter : tone.sky)

export default function Receivables() {
  const s = useStore()
  const [view, setView] = useState<'customers' | 'bills'>('customers')
  const [collecting, setCollecting] = useState<Receivable | null>(null)
  const [editing, setEditing] = useState<CreditCustomer | null>(null)
  const open = s.receivables.map((r) => ({ r, left: r.amount - paidOf(r) })).filter((x) => x.left > 0)
  const total = open.reduce((a, x) => a + x.left, 0)
  const old = open.filter((x) => age(x.r) >= 60).reduce((a, x) => a + x.left, 0)
  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)
  const collected = s.receivables.flatMap((r) => r.collections).filter((c) => new Date(c.at) >= monthStart).reduce((a, c) => a + c.amount, 0)

  return (
    <div className="a-page">
      <PageHead
        title="To collect"
        sub="Bills settled on a credit account become money owed by that customer. Send statements, chase the old ones and record what comes in."
        actions={
          <Button variant="primary" icon={<Plus />} onClick={() => setEditing({ id: newId(), name: '', contact: '', email: '', phone: '', limit: 5_000_000 })}>
            Add credit customer
          </Button>
        }
      />
      <div className="a-grid">
        <div className="a-span-3">
          <Stat label="Owed to Puzzles" value={money(s, total)} icon={<HandCoins />} foot={<span>{open.length} open bills</span>} />
        </div>
        <div className="a-span-3">
          <Stat label="Over 60 days" value={<span className={old ? 'a-danger' : ''}>{money(s, old)}</span>} icon={<Hourglass />} foot={<span>Chase these first</span>} />
        </div>
        <div className="a-span-3">
          <Stat label="Collected this month" value={money(s, collected)} icon={<CheckCheck />} />
        </div>
        <div className="a-span-3">
          <Stat label="Credit customers" value={s.customers.length} icon={<Users />} foot={<span>{new Set(open.map((x) => x.r.customerId)).size} owe money now</span>} />
        </div>
      </div>

      <Tabs label="View" value={view} onChange={setView} items={[{ value: 'customers', label: 'By customer', count: s.customers.length }, { value: 'bills', label: 'By bill', count: open.length }]} />

      <div className="a-card is-flush">
        <div className="a-table-wrap">
          {view === 'customers' ? (
            <table className="a-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th className="is-num">Open bills</th>
                  <th>Oldest</th>
                  <th style={{ width: 200 }}>Credit used</th>
                  <th className="is-num">Owed</th>
                  <th className="is-actions"><span className="a-sr">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {s.customers.map((c) => {
                  const mine = open.filter((x) => x.r.customerId === c.id)
                  const owed = mine.reduce((a, x) => a + x.left, 0)
                  const oldest = Math.max(0, ...mine.map((x) => age(x.r)))
                  const reminded = s.receivables.find((r) => r.customerId === c.id && r.lastReminder)?.lastReminder
                  return (
                    <tr key={c.id}>
                      <td>
                        <div className="a-row">
                          <Avatar name={c.name} />
                          <div className="a-cell-main">
                            <strong>{c.name}</strong>
                            <span>
                              {c.contact} · {c.email}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="is-num">{mine.length}</td>
                      <td>{mine.length ? <Status c={ageTone(oldest)}>{oldest} {oldest === 1 ? 'day' : 'days'}</Status> : <span className="a-faint">—</span>}</td>
                      <td>
                        <div className="a-stack-s" style={{ gap: 6 }}>
                          <div className="a-bar" style={{ height: 6 }}>
                            <i style={{ width: `${Math.min(100, (owed / c.limit) * 100)}%`, background: owed > c.limit ? 'var(--danger)' : 'var(--accent)' }} />
                          </div>
                          <span className="a-small a-muted a-num">of {money(s, c.limit)}</span>
                        </div>
                      </td>
                      <td className="is-num a-strong">{money(s, owed)}</td>
                      <td className="is-actions">
                        <Button size="xs" icon={<Mail />} disabled={!owed} title={reminded ? `Last sent ${since(reminded)}` : undefined} onClick={() => { remindCustomer(c.id); toast(`Statement emailed to ${c.email}.`) }}>
                          Send statement
                        </Button>
                        <Button size="xs" variant="ghost" onClick={() => setEditing(c)}>
                          Edit
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ) : open.length === 0 ? (
            <Empty icon={<CheckCheck />} title="Nobody owes anything." body="Pay a bill with Credit account on the Bills page to start a tab for a customer." />
          ) : (
            <table className="a-table">
              <thead>
                <tr>
                  <th>Bill</th>
                  <th>Customer</th>
                  <th>Issued</th>
                  <th>Age</th>
                  <th className="is-num">Amount</th>
                  <th className="is-num">Left</th>
                  <th className="is-actions"><span className="a-sr">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {open
                  .sort((a, b) => age(b.r) - age(a.r))
                  .map(({ r, left }) => (
                    <tr key={r.id}>
                      <td className="a-strong">#{r.billNo}</td>
                      <td>{s.customers.find((c) => c.id === r.customerId)?.name}</td>
                      <td className="a-muted">{fmtDate(r.issuedAt)}</td>
                      <td>
                        <Status c={ageTone(age(r))}>{age(r)} days</Status>
                      </td>
                      <td className="is-num">{money(s, r.amount)}</td>
                      <td className="is-num a-strong">{money(s, left)}</td>
                      <td className="is-actions">
                        <Button size="xs" icon={<HandCoins />} onClick={() => setCollecting(r)}>
                          Collect
                        </Button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <CollectDialog r={collecting} onClose={() => setCollecting(null)} />
      <CustomerDialog c={editing} onClose={() => setEditing(null)} />
    </div>
  )
}

function CollectDialog({ r, onClose }: { r: Receivable | null; onClose: () => void }) {
  const s = useStore()
  const left = r ? r.amount - paidOf(r) : 0
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<'bank' | 'cash' | 'qr'>('bank')
  const [ref, setRef] = useState('')
  useEffect(() => {
    if (r) {
      setAmount(String(toRupees(left)))
      setRef('')
    }
  }, [r, left])
  const amt = toPaisa(amount || 0)
  const name = s.customers.find((c) => c.id === r?.customerId)?.name
  return (
    <Dialog
      open={!!r}
      onClose={onClose}
      title={`Collect from ${name}`}
      sub={r ? `Bill #${r.billNo}. ${money(s, left)} left of ${money(s, r.amount)}.` : ''}
      onSubmit={() => {
        if (!r) return
        collect(r.id, amt, method, ref || undefined)
        toast(`${money(s, amt)} collected from ${name}.`)
        onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!(amt > 0 && amt <= left)}>Record {money(s, amt)}</Button>
        </>
      }
    >
      <Tabs label="Received by" value={method} onChange={setMethod} items={(['bank', 'cash', 'qr'] as const).map((m) => ({ value: m, label: methodLabel(m) }))} />
      <div className="a-form">
        <Field label="Amount" htmlFor="c-amt">
          <MoneyInput id="c-amt" value={amount} onChange={setAmount} symbol={symbolFor(s)} required />
        </Field>
        <Field label="Reference" htmlFor="c-ref">
          <input id="c-ref" className="a-input" value={ref} onChange={(e) => setRef(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  )
}

function CustomerDialog({ c, onClose }: { c: CreditCustomer | null; onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState<CreditCustomer | null>(c)
  const [limit, setLimit] = useState('')
  useEffect(() => {
    setF(c)
    setLimit(c ? String(toRupees(c.limit)) : '')
  }, [c])
  const isNew = c && !s.customers.some((x) => x.id === c.id)
  return (
    <Dialog
      open={!!c}
      onClose={onClose}
      title={isNew ? 'Add a credit customer' : `Edit ${c?.name}`}
      sub="Credit customers can settle bills later. Statements go to this email."
      onSubmit={() => {
        if (!f) return
        upsertCustomer({ ...f, limit: toPaisa(limit) })
        toast(`${f.name} saved.`)
        onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">Save customer</Button>
        </>
      }
    >
      {f && (
        <div className="a-form">
          <Field label="Name" htmlFor="cu-name" full>
            <input id="cu-name" className="a-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required autoFocus />
          </Field>
          <Field label="Contact person" htmlFor="cu-contact">
            <input id="cu-contact" className="a-input" value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} />
          </Field>
          <Field label="Phone" htmlFor="cu-phone">
            <input id="cu-phone" className="a-input" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          </Field>
          <Field label="Email for statements" htmlFor="cu-email">
            <input id="cu-email" className="a-input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
          </Field>
          <Field label="Credit limit" htmlFor="cu-limit">
            <MoneyInput id="cu-limit" value={limit} onChange={setLimit} symbol={symbolFor(s)} required />
          </Field>
        </div>
      )}
    </Dialog>
  )
}
