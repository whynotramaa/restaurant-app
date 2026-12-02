'use client'

import { useState } from 'react'
import { Download, Sparkles } from 'lucide-react'
import { claimBill, currentUser, fmtDateTime, methodLabel, money, receiptFor, tabTotals, useStore, type Tab } from '@resto/core'
import { useMounted, useParams, BASE } from '@/lib/web'
import { saveReceipt } from '@/lib/receipt-image'
import { EmailSignIn, Mark, Shell, toast } from '@/components/ui'

export default function ReceiptPage() {
  const mounted = useMounted()
  const params = useParams()
  const s = useStore()
  if (!mounted || !params) return <div className="g-shell" />
  const tab = receiptFor(s, params.get('b') ?? '', params.get('k') ?? '')
  if (!tab)
    return (
      <Shell>
        <section className="g-hero">
          <h1>This receipt link has expired.</h1>
          <p>Receipt links work for 30 days after a visit. Ask Puzzles for a copy, or sign in to see every bill on your account.</p>
          <a className="m-btn m-btn-secondary" href={`${BASE}/me`}>Sign in</a>
        </section>
      </Shell>
    )
  return <Receipt tab={tab} />
}

function Receipt({ tab }: { tab: Tab }) {
  const s = useStore()
  const user = currentUser(s)
  const t = tabTotals(s, tab)
  const [busy, setBusy] = useState(false)
  const [claimed, setClaimed] = useState('')
  const mine = !!user && tab.userId === user.id && tab.pointsPosted !== undefined
  const estimate = Math.floor((t.total / 10_000) * s.settings.pointsPer100)

  const save = async () => {
    setBusy(true)
    await saveReceipt(s, tab).catch(() => toast('The image could not be made. Try again.', true))
    setBusy(false)
  }
  const claim = (email: string) => {
    const r = claimBill(tab.id, email)
    if (!r.ok) return toast(r.msg, true)
    setClaimed(r.msg)
    toast(r.msg)
  }

  return (
    <Shell>
      <div data-theme="light" className="g-light">
        <article className="g-receipt" aria-label={`Bill ${tab.billNo}`}>
          <div className="g-receipt-head">
            <Mark />
            <div>
              <h1>{s.settings.restaurant}</h1>
              <span className="g-muted">{s.settings.address}</span>
            </div>
          </div>
          <span className="g-muted">Bill #{tab.billNo} · {tab.tableLabel ? `Table ${tab.tableLabel}` : 'Counter'} · {fmtDateTime(tab.closedAt ?? tab.openedAt)}</span>
          <hr />
          <div className="g-lines">
            {tab.lines.filter((l) => l.state !== 'voided').map((l) => (
              <div key={l.id} className="g-line">
                <span>{l.qty} × {l.name}{l.mods ? <small>{l.mods}</small> : null}</span>
                <span className="m-num">{money(s, l.price * l.qty)}</span>
              </div>
            ))}
          </div>
          <hr />
          <div className="g-totals">
            <div><span>Subtotal</span><span>{money(s, t.subtotal)}</span></div>
            {t.discount ? <div><span>Discount{tab.discount ? `, ${tab.discount.reason}` : ''}</span><span>−{money(s, t.discount)}</span></div> : null}
            {t.serviceCharge ? <div><span>Service charge</span><span>{money(s, t.serviceCharge)}</span></div> : null}
            <div className="is-total"><span>Total</span><span>{money(s, t.total)}</span></div>
            {tab.payments.map((p) => <div key={p.id}><span>Paid by {methodLabel(p.method).toLowerCase()}</span><span>{money(s, p.amount)}</span></div>)}
          </div>
          <span className="g-muted" style={{ textAlign: 'center' }}>Thank you for dining with us.</span>
        </article>
      </div>

      <button type="button" className="m-btn m-btn-primary m-btn-block" onClick={save} disabled={busy}><Download size={18} /> {busy ? 'Making the image' : 'Save image'}</button>

      <section className="g-card" aria-labelledby="points">
        <h3 id="points"><Sparkles size={18} style={{ display: 'inline', verticalAlign: '-3px' }} /> {mine || claimed ? 'Points collected' : `Collect ${estimate} points for this bill`}</h3>
        {mine || claimed ? (
          <>
            <p className="g-muted">{claimed || `${tab.pointsPosted} points went to your card.`} This bill is saved on your account.</p>
            <a className="m-btn m-btn-secondary" href={`${BASE}/me`}>Open my card</a>
          </>
        ) : user ? (
          <button type="button" className="m-btn m-btn-ink" onClick={() => claim(user.email)}>Collect as {user.name || user.email}</button>
        ) : (
          <EmailSignIn cta="Email me a code" intro="Sign in with your email. The points and this bill go to your account, and you can see them in the Puzzles app too." onDone={claim} />
        )}
      </section>
    </Shell>
  )
}
