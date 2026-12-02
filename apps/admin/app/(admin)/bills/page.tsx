'use client'

import { useEffect, useMemo, useState } from 'react'
import { Search, Smartphone, User, Percent, Split, Printer, Banknote, CreditCard, QrCode, BookUser, Undo2, X, Ban } from 'lucide-react'
import { splitEvenly } from '@resto/domain'
import { useStore, money, tabTotals, isToday, applyDiscount, removeDiscount, recordPayment, voidLine, requestRefund, methodLabel, channelLabel, symbolFor, isOwner, discountLabel } from '@resto/core'
import { fmtTime, fmtDateTime, toPaisa, toRupees } from '@resto/core'
import { PageHead, Card, Button, Status, Empty, Dialog, Field, Tabs, MoneyInput, toast, tone } from '@/components/ui'
import { Member } from '@/components/member'
import { useQueryFlag } from '@/components/bits'
import type { Line, PayMethod, State, Tab } from '@resto/core'

const STATUS: Record<string, [string, string]> = {
  open: ['Open', tone.sky],
  requested: ['Bill asked', 'var(--status-bill)'],
  partially_paid: ['Part paid', tone.butter],
  paid: ['Paid', tone.success],
  voided: ['Voided', tone.danger],
}

export default function Bills() {
  const s = useStore()
  const [view, setView] = useState<'open' | 'paid' | 'credit'>('open')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const [tabFlag] = useQueryFlag('tab')
  useEffect(() => {
    if (!tabFlag) return
    setSel(tabFlag)
    const t = s.tabs.find((x) => x.id === tabFlag)
    if (t?.status === 'paid') setView('paid')
  }, [tabFlag])

  const lists = useMemo(() => {
    const open = s.tabs.filter((t) => t.kind === 'bill' && !['paid', 'voided'].includes(t.status) && t.lines.length > 0)
    const paid = s.tabs.filter((t) => t.kind === 'bill' && t.status === 'paid' && t.closedAt && isToday(t.closedAt))
    const credit = s.tabs.filter((t) => t.kind === 'credit_note')
    return { open, paid, credit }
  }, [s.tabs])
  const list = lists[view]
    .filter((t) => {
      const k = q.toLowerCase()
      return !k || String(t.billNo ?? '').includes(k) || String(t.no).includes(k) || (t.tableLabel ?? '').toLowerCase().includes(k) || (t.name ?? '').toLowerCase().includes(k)
    })
    .sort((a, b) => (b.closedAt ?? b.openedAt).localeCompare(a.closedAt ?? a.openedAt))
  const tab = s.tabs.find((t) => t.id === sel)
  const paidSum = lists.paid.reduce((a, t) => a + tabTotals(s, t).total, 0)

  return (
    <div className="a-page">
      <PageHead title="Bills" sub={`${lists.open.length} open, ${lists.paid.length} paid today for ${money(s, paidSum)}. A paid bill never changes. Corrections are credit notes.`} />
      <div className="a-between a-wrap">
        <Tabs
          label="Bills"
          value={view}
          onChange={(v) => {
            setView(v)
            setSel(null)
          }}
          items={[
            { value: 'open', label: 'Open', count: lists.open.length },
            { value: 'paid', label: 'Paid today', count: lists.paid.length },
            { value: 'credit', label: 'Credit notes', count: lists.credit.length },
          ]}
        />
        <div className="a-search" style={{ width: 280, maxWidth: '100%' }}>
          <Search aria-hidden="true" />
          <input className="a-input" placeholder="Bill number, table or name" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search bills" />
        </div>
      </div>

      <div className="a-grid" style={{ alignItems: 'start' }}>
        <div className="a-span-7">
          <div className="a-card is-flush">
            {list.length === 0 ? (
              <Empty art="ticket" title={view === 'open' ? 'No open bills.' : view === 'paid' ? 'No bills paid yet today.' : 'No credit notes.'} body={view === 'credit' ? 'Refunds on paid bills become credit notes once the owner approves them.' : 'Bills appear as soon as a table or counter order has items.'} />
            ) : (
              <div className="a-table-wrap">
                <table className="a-table">
                  <thead>
                    <tr>
                      <th>Bill</th>
                      <th>For</th>
                      <th>{view === 'open' ? 'Opened' : 'Closed'}</th>
                      <th>Status</th>
                      <th className="is-num">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((t) => {
                      const tot = tabTotals(s, t)
                      return (
                        <tr key={t.id} className="is-click" onClick={() => setSel(t.id)} style={sel === t.id ? { background: 'var(--surface-2)' } : undefined}>
                          <td>
                            <button type="button" onClick={() => setSel(t.id)} style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }} className="a-cell-main" aria-pressed={sel === t.id}>
                              <strong>{t.billNo ? `#${t.billNo}` : `Order #${t.no}`}</strong>
                              <span>{channelLabel(t.channel)}</span>
                            </button>
                          </td>
                          <td>{t.tableLabel ? `Table ${t.tableLabel}` : t.name}</td>
                          <td className="a-num a-muted">{fmtTime(t.closedAt ?? t.openedAt)}</td>
                          <td>
                            <Status c={STATUS[t.status][1]}>{t.kind === 'credit_note' ? 'Credit note' : STATUS[t.status][0]}</Status>
                          </td>
                          <td className="is-num a-strong">{money(s, tot.total)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
        <div className="a-span-5 a-panel">{tab ? <BillDetail key={tab.id} t={tab} /> : <Card><Empty art="ticket" title="Pick a bill" body="Select a bill to see each line and who added it, discount, split, take payment or print." /></Card>}</div>
      </div>
    </div>
  )
}

function Origin({ l }: { l: Line }) {
  return l.origin.kind === 'guest' ? (
    <span className="a-origin is-guest" title="Added from a guest phone">
      <Smartphone aria-hidden="true" />
      Phone {l.origin.device}
    </span>
  ) : (
    <span className="a-origin" title="Added by staff">
      <User aria-hidden="true" />
      {l.origin.name}
    </span>
  )
}

function BillDetail({ t }: { t: Tab }) {
  const s = useStore()
  const tot = tabTotals(s, t)
  const [dlg, setDlg] = useState<'discount' | 'split' | 'pay' | 'refund' | null>(null)
  const [voiding, setVoiding] = useState<Line | null>(null)
  const done = t.status === 'paid'
  const m = (n: number) => money(s, n)

  return (
    <Card>
      <div className="a-between" style={{ alignItems: 'flex-start' }}>
        <div className="a-cell-main">
          <span className="a-eyebrow">
            {channelLabel(t.channel)} · {fmtDateTime(t.openedAt)}
          </span>
          <strong style={{ fontSize: 20, lineHeight: '28px', marginTop: 4 }}>
            {t.kind === 'credit_note' ? t.name : t.tableLabel ? `Table ${t.tableLabel}` : t.name}
          </strong>
          <span>
            {t.billNo ? `Bill #${t.billNo}` : `Order #${t.no}, numbered when paid`}
            {t.guests ? ` · ${t.guests} guests` : ''}
          </span>
        </div>
        <Status c={STATUS[t.status][1]}>{t.kind === 'credit_note' ? 'Credit note' : STATUS[t.status][0]}</Status>
      </div>

      <Member t={t} />

      <div className="a-list">
        {t.lines.map((l) => (
          <div key={l.id} className="a-list-row" style={{ alignItems: 'flex-start', opacity: l.state === 'voided' ? 0.55 : 1 }}>
            <div className="a-stack-s a-grow" style={{ gap: 6 }}>
              <span style={{ textDecoration: l.state === 'voided' ? 'line-through' : undefined }}>
                <span className="a-strong">{l.qty} ×</span> {l.name}
                {l.mods && <span className="a-muted"> · {l.mods}</span>}
              </span>
              <span className="a-row-s a-wrap">
                <Origin l={l} />
                <span className="a-small a-faint">{fmtTime(l.at)}</span>
                {l.state === 'voided' && <span className="a-small a-danger">Voided · {l.voidReason}</span>}
              </span>
            </div>
            <span className="a-num a-strong" style={{ paddingTop: 0 }}>{m(l.price * l.qty)}</span>
            {!done && l.state !== 'voided' && (
              <Button size="xs" variant="ghost" icon={<Ban />} aria-label={`Void ${l.name}`} onClick={() => setVoiding(l)} />
            )}
          </div>
        ))}
      </div>

      <div className="a-totals">
        <div>
          <span>Subtotal</span>
          <span>{m(tot.subtotal)}</span>
        </div>
        {tot.discount > 0 && (
          <div>
            <span>
              Discount {discountLabel(s, t.discount)} · {t.discount?.reason}
              {!done && (
                <button type="button" className="a-remove" onClick={() => { removeDiscount(t.id); toast('Discount removed.') }} aria-label="Remove discount">
                  <X aria-hidden="true" />
                </button>
              )}
            </span>
            <span className="a-success">−{m(tot.discount)}</span>
          </div>
        )}
        {tot.serviceCharge > 0 && (
          <div>
            <span>Service charge {s.settings.serviceChargeBps / 100}%</span>
            <span>{m(tot.serviceCharge)}</span>
          </div>
        )}
        {tot.rounding !== 0 && (
          <div>
            <span>Rounding</span>
            <span>{money(s, tot.rounding, true)}</span>
          </div>
        )}
        <div className="is-total" style={{ alignItems: 'baseline' }}>
          <span>Total</span>
          <span className="a-num" style={{ font: '500 34px/40px var(--font-sans)', letterSpacing: '-.03em' }}>{m(tot.total)}</span>
        </div>
        {t.payments.map((p) => (
          <div key={p.id}>
            <span>
              {methodLabel(p.method)} · {p.by} · {fmtTime(p.at)}
              {p.ref ? ` · ${p.ref}` : ''}
            </span>
            <span>{m(p.amount)}</span>
          </div>
        ))}
        {!done && tot.paid > 0 && (
          <div className="a-strong">
            <span style={{ color: 'var(--ink)' }}>Left to pay</span>
            <span>{m(tot.due)}</span>
          </div>
        )}
      </div>

      {t.kind === 'bill' &&
        (done ? (
          <div className="a-row">
            <Button className="a-grow" icon={<Printer />} onClick={() => printBill(s, t)}>
              Print receipt
            </Button>
            <Button className="a-grow" variant="danger" icon={<Undo2 />} onClick={() => setDlg('refund')}>
              {isOwner(s) ? 'Issue refund' : 'Ask to refund'}
            </Button>
          </div>
        ) : (
          <div className="a-stack-s">
            <Button variant="primary" block icon={<Banknote />} onClick={() => setDlg('pay')} disabled={tot.items === 0}>
              Record payment · {m(tot.due)}
            </Button>
            <div className="a-row">
              <Button className="a-grow" icon={<Percent />} onClick={() => setDlg('discount')}>
                Discount
              </Button>
              <Button className="a-grow" icon={<Split />} onClick={() => setDlg('split')}>
                Split
              </Button>
              <Button variant="ghost" icon={<Printer />} aria-label="Print bill" onClick={() => printBill(s, t)} />
            </div>
          </div>
        ))}

      <DiscountDialog open={dlg === 'discount'} onClose={() => setDlg(null)} t={t} />
      <SplitDialog open={dlg === 'split'} onClose={() => setDlg(null)} t={t} />
      <PayDialog open={dlg === 'pay'} onClose={() => setDlg(null)} t={t} />
      <RefundDialog open={dlg === 'refund'} onClose={() => setDlg(null)} t={t} />
      <VoidDialog line={voiding} onClose={() => setVoiding(null)} t={t} />
    </Card>
  )
}

const REASONS_DISC = ['Regular guest', 'Birthday', 'Staff meal', 'Slow service', 'Complaint']
const REASONS_VOID = ['Guest changed their mind', 'Entered twice', 'Wrong item', 'Out of stock', 'Quality issue']

function ReasonChips({ list, value, onChange }: { list: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="a-chips a-wrap" role="group" aria-label="Reason">
      {list.map((r) => (
        <button key={r} type="button" className="m-chip" aria-pressed={value === r} onClick={() => onChange(r)}>
          {r}
        </button>
      ))}
    </div>
  )
}

function DiscountDialog({ open, onClose, t }: { open: boolean; onClose: () => void; t: Tab }) {
  const s = useStore()
  const [kind, setKind] = useState<'percent' | 'flat'>('percent')
  const [val, setVal] = useState('10')
  const [reason, setReason] = useState('')
  useEffect(() => {
    if (open) {
      setKind('percent')
      setVal('10')
      setReason('')
    }
  }, [open])
  const limit = s.settings.discountLimitBps / 100
  const over = kind === 'percent' && Number(val) > limit && !isOwner(s)
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Discount this bill"
      sub={isOwner(s) ? 'As the owner, any discount applies straight away.' : `You can give up to ${limit}% yourself. Above that, the owner approves.`}
      onSubmit={() => {
        const r = applyDiscount(t.id, kind === 'percent' ? { kind, bps: Math.round(Number(val) * 100) } : { kind, amount: toPaisa(val) }, reason)
        toast(r.msg, { tone: r.ok || r.requested ? 'success' : 'danger' })
        onClose()
      }}
      footer={
        <>
          <span className="a-grow">Written to the audit log with your name.</span>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!reason || !(Number(val) > 0)}>
            {over ? 'Ask the owner' : 'Apply discount'}
          </Button>
        </>
      }
    >
      <Tabs label="Discount type" value={kind} onChange={setKind} items={[{ value: 'percent', label: 'Percent' }, { value: 'flat', label: 'Amount' }]} />
      <Field label={kind === 'percent' ? 'Percent off' : 'Amount off'} htmlFor="disc-val" help={over ? `Over your ${limit}% limit. This becomes a request.` : undefined}>
        {kind === 'percent' ? <input id="disc-val" className="a-input" type="number" min={1} max={100} value={val} onChange={(e) => setVal(e.target.value)} autoFocus /> : <MoneyInput id="disc-val" value={val} onChange={setVal} symbol={symbolFor(s)} autoFocus />}
      </Field>
      <div className="a-field">
        <span className="a-field-label">Reason</span>
        <ReasonChips list={REASONS_DISC} value={reason} onChange={setReason} />
      </div>
    </Dialog>
  )
}

function SplitDialog({ open, onClose, t }: { open: boolean; onClose: () => void; t: Tab }) {
  const s = useStore()
  const tot = tabTotals(s, t)
  const [n, setN] = useState(Math.max(2, t.guests))
  const parts = splitEvenly(tot.due, Math.max(1, n))
  return (
    <Dialog open={open} onClose={onClose} title="Split the bill" sub="Shares are rounded so they add up to the exact total. Record each share as its own payment." footer={<Button variant="primary" onClick={onClose}>Done</Button>}>
      <Field label="Number of shares" htmlFor="split-n">
        <input id="split-n" className="a-input" type="number" min={2} max={20} value={n} onChange={(e) => setN(Math.min(20, Math.max(1, Number(e.target.value) || 1)))} />
      </Field>
      <div className="a-list">
        {parts.map((p, i) => (
          <div key={i} className="a-list-row">
            <span className="a-grow">Share {i + 1}</span>
            <span className="a-num a-strong">{money(s, p, true)}</span>
          </div>
        ))}
      </div>
    </Dialog>
  )
}

const METHODS: { id: PayMethod; label: string; icon: React.ReactNode }[] = [
  { id: 'cash', label: 'Cash', icon: <Banknote /> },
  { id: 'qr', label: 'QR', icon: <QrCode /> },
  { id: 'card', label: 'Card', icon: <CreditCard /> },
  { id: 'credit', label: 'Credit account', icon: <BookUser /> },
]

function PayDialog({ open, onClose, t }: { open: boolean; onClose: () => void; t: Tab }) {
  const s = useStore()
  const tot = tabTotals(s, t)
  const [method, setMethod] = useState<PayMethod>('cash')
  const [amount, setAmount] = useState('')
  const [tendered, setTendered] = useState('')
  const [ref, setRef] = useState('')
  const [customer, setCustomer] = useState('')
  useEffect(() => {
    if (!open) return
    setMethod('cash')
    setAmount(String(toRupees(tot.due)))
    setTendered('')
    setRef('')
    setCustomer('')
  }, [open])
  const amt = toPaisa(amount || 0)
  const change = toPaisa(tendered || 0) - amt
  const shift = s.shifts.find((x) => !x.closedAt)
  const valid = amt > 0 && amt <= tot.due && (method !== 'credit' || customer) && (method !== 'cash' || !!shift)
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Take ${money(s, tot.due)}`}
      sub={t.tableLabel ? `Table ${t.tableLabel}` : t.name}
      onSubmit={() => {
        recordPayment(t.id, method, amt, ref || undefined, customer || undefined)
        toast(amt >= tot.due ? `Bill paid by ${methodLabel(method).toLowerCase()}.` : `${money(s, amt)} recorded. ${money(s, tot.due - amt)} left.`)
        onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!valid}>
            Record {money(s, amt)}
          </Button>
        </>
      }
    >
      <div className="a-chips a-wrap" role="group" aria-label="Payment method">
        {METHODS.map((x) => (
          <button key={x.id} type="button" className="m-chip" aria-pressed={method === x.id} onClick={() => setMethod(x.id)} style={{ height: 40 }}>
            {x.label}
          </button>
        ))}
      </div>
      <Field label="Amount" htmlFor="pay-amt" help={amt < tot.due && amt > 0 ? `${money(s, tot.due - amt)} stays open for another payment.` : amt > tot.due ? 'More than the amount due.' : undefined}>
        <MoneyInput id="pay-amt" value={amount} onChange={setAmount} symbol={symbolFor(s)} />
      </Field>
      {method === 'cash' &&
        (shift ? (
          <Field label="Cash handed over" htmlFor="pay-tender" help={tendered && change >= 0 ? `Give back ${money(s, change, true)}.` : 'Optional. Shows the change to give.'}>
            <MoneyInput id="pay-tender" value={tendered} onChange={setTendered} symbol={symbolFor(s)} />
          </Field>
        ) : (
          <div className="a-banner is-danger">
            <Ban aria-hidden="true" />
            <span>No cash shift is open. Open one on the Cash shift page before taking cash.</span>
          </div>
        ))}
      {(method === 'qr' || method === 'card') && (
        <Field label={method === 'qr' ? 'QR reference' : 'Card last four digits'} htmlFor="pay-ref" help={method === 'qr' ? 'Record QR only after the guest shows the paid screen.' : undefined}>
          <input id="pay-ref" className="a-input" value={ref} onChange={(e) => setRef(e.target.value)} />
        </Field>
      )}
      {method === 'credit' && (
        <Field label="Credit customer" htmlFor="pay-cust" help="The amount moves to To collect for this customer.">
          <select id="pay-cust" className="a-select" value={customer} onChange={(e) => setCustomer(e.target.value)} required>
            <option value="">Choose a customer</option>
            {s.customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      )}
    </Dialog>
  )
}

function VoidDialog({ line, onClose, t }: { line: Line | null; onClose: () => void; t: Tab }) {
  const s = useStore()
  const [reason, setReason] = useState('')
  useEffect(() => setReason(''), [line])
  const cooking = line && ['preparing', 'ready', 'served'].includes(line.state)
  const needsOk = cooking && !isOwner(s)
  return (
    <Dialog
      open={!!line}
      onClose={onClose}
      title={line ? `Void ${line.qty} × ${line.name}?` : ''}
      sub={needsOk ? 'Cooking has started, so the owner approves this void. The item stays on the bill until then.' : 'The item comes off the bill. The kitchen sees the cancellation.'}
      onSubmit={() => {
        if (!line) return
        const r = voidLine(t.id, line.id, reason)
        toast(r.msg)
        onClose()
      }}
      footer={
        <>
          <span className="a-grow">Logged with your name and reason.</span>
          <Button variant="ghost" onClick={onClose}>
            Keep item
          </Button>
          <Button type="submit" variant="danger" disabled={!reason}>
            {needsOk ? 'Ask to void' : 'Void item'}
          </Button>
        </>
      }
    >
      <div className="a-field">
        <span className="a-field-label">Reason</span>
        <ReasonChips list={REASONS_VOID} value={reason} onChange={setReason} />
      </div>
    </Dialog>
  )
}

function RefundDialog({ open, onClose, t }: { open: boolean; onClose: () => void; t: Tab }) {
  const s = useStore()
  const tot = tabTotals(s, t)
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  useEffect(() => {
    if (open) {
      setAmount('')
      setReason('')
    }
  }, [open])
  const amt = toPaisa(amount || 0)
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Refund on bill #${t.billNo}`}
      sub={isOwner(s) ? 'A credit note is issued against this bill. The bill itself stays as it was.' : 'The owner approves refunds. Once approved, a credit note is issued against this bill.'}
      onSubmit={() => {
        const r = requestRefund(t.id, amt, reason)
        toast(r.msg)
        onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" disabled={!(amt > 0 && amt <= tot.total) || !reason.trim()}>
            {isOwner(s) ? 'Issue credit note' : 'Ask to refund'}
          </Button>
        </>
      }
    >
      <Field label="Amount to refund" htmlFor="ref-amt" help={`Up to ${money(s, tot.total)}.`}>
        <MoneyInput id="ref-amt" value={amount} onChange={setAmount} symbol={symbolFor(s)} autoFocus />
      </Field>
      <Field label="Reason" htmlFor="ref-reason">
        <input id="ref-reason" className="a-input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Dish sent back as too salty" />
      </Field>
    </Dialog>
  )
}

function printBill(s: State, t: Tab) {
  const tot = tabTotals(s, t)
  const m = (n: number) => money(s, n)
  const w = window.open('', '_blank', 'width=420,height=720')
  if (!w) return toast('Allow pop-ups to print bills.', { tone: 'danger' })
  const rows = t.lines.filter((l) => l.state !== 'voided').map((l) => `<tr><td>${l.qty} × ${l.name}</td><td>${m(l.price * l.qty)}</td></tr>`).join('')
  w.document.write(`<!doctype html><title>Bill ${t.billNo ?? t.no}</title><style>body{font-family:Georgia,serif;width:300px;margin:24px auto;color:#1b1a17}h1{font-size:22px;margin:0}p{margin:2px 0;font-size:12px;color:#67645b}table{width:100%;border-collapse:collapse;margin:16px 0;font-family:Arial,sans-serif;font-size:13px}td{padding:4px 0}td:last-child{text-align:right}.t td{border-top:1px solid #ccc;padding-top:8px;font-weight:bold;font-size:16px}.f{margin-top:24px;text-align:center}</style>
<h1>${s.settings.restaurant}</h1><p>${s.settings.address}</p><p>${s.settings.phone}</p><p style="margin-top:12px">${t.billNo ? `Bill #${t.billNo}` : `Order #${t.no}`} · ${t.tableLabel ? `Table ${t.tableLabel}` : t.name} · ${fmtDateTime(t.closedAt ?? t.openedAt)}</p>
<table>${rows}<tr><td>Subtotal</td><td>${m(tot.subtotal)}</td></tr>${tot.discount ? `<tr><td>Discount</td><td>−${m(tot.discount)}</td></tr>` : ''}${tot.serviceCharge ? `<tr><td>Service charge</td><td>${m(tot.serviceCharge)}</td></tr>` : ''}<tr class="t"><td>Total</td><td>${m(tot.total)}</td></tr>${t.payments.map((p) => `<tr><td>${methodLabel(p.method)}</td><td>${m(p.amount)}</td></tr>`).join('')}</table>
<p class="f">Thank you for dining with us.</p><script>onload=()=>print()<\/script>`)
  w.document.close()
}
