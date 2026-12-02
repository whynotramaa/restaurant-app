'use client'

import { useState } from 'react'
import { Megaphone, Send } from 'lucide-react'
import { audienceLabel, audienceOf, AUDIENCES, CAMPAIGN_GAP_DAYS, DIETS, fmtDate, me, offerValue, sendCampaign, symbolFor, toPaisa, useStore, type AudienceKind, type DinerDiet, type OfferKind } from '@resto/core'
import { Button, Card, Dialog, Empty, Field, MoneyInput, PageHead, Tabs, toast } from '@/components/ui'

export default function Campaigns() {
  const s = useStore()
  const [open, setOpen] = useState(false)
  return (
    <div className="a-page">
      <PageHead title="Campaigns" sub={`Offers go to users who opted in, by email, to their offers inbox and as a push. Nobody gets more than one every ${CAMPAIGN_GAP_DAYS} days.`} actions={<Button variant="primary" icon={<Send />} onClick={() => setOpen(true)}>New campaign</Button>} />
      {s.campaigns.length ? (
        <div className="a-card is-flush">
          <div className="a-table-wrap">
            <table className="a-table">
              <thead>
                <tr><th>Offer</th><th>Audience</th><th>Sent</th><th className="a-num">Reached</th><th className="a-num">Skipped</th></tr>
              </thead>
              <tbody>
                {s.campaigns.map((cp) => (
                  <tr key={cp.id}>
                    <td><div className="a-cell-main"><strong>{cp.title}</strong><span className="a-small a-muted">{offerValue(s, cp)} · {cp.days} {cp.days === 1 ? 'day' : 'days'}</span></div></td>
                    <td>{audienceLabel(s, cp.audience)}</td>
                    <td>{fmtDate(cp.at)} · {cp.by}</td>
                    <td className="a-num">{cp.reached}</td>
                    <td className="a-num a-muted">{cp.skipped}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <Card><Empty icon={<Megaphone />} title="No campaigns yet" body="Pick an audience, attach an offer, and send it." action={<Button variant="primary" onClick={() => setOpen(true)}>New campaign</Button>} /></Card>
      )}
      {open && <NewCampaign onClose={() => setOpen(false)} />}
    </div>
  )
}

function NewCampaign({ onClose }: { onClose: () => void }) {
  const s = useStore()
  const [kind, setKind] = useState<AudienceKind>('recent')
  const [ref, setRef] = useState('')
  const [offer, setOffer] = useState<OfferKind>('percent')
  const [pct, setPct] = useState('10')
  const [flat, setFlat] = useState('')
  const [itemId, setItemId] = useState('')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [days, setDays] = useState('14')
  const needsRef = kind === 'tier' || kind === 'diet' || kind === 'likes'
  const refs = kind === 'tier' ? s.loyalty.tiers.map((t) => ({ value: t.id, label: t.name })) : kind === 'diet' ? (Object.keys(DIETS) as DinerDiet[]).map((d) => ({ value: d, label: DIETS[d] })) : s.categories.map((c) => ({ value: c.id, label: c.name }))
  const audience = { kind, ref: needsRef ? ref || undefined : undefined }
  const { reach, capped } = audienceOf(s, audience)
  const value = offer === 'percent' ? Math.round(Number(pct) * 100) : offer === 'flat' ? toPaisa(flat) : 0
  return (
    <Dialog
      open
      wide
      onClose={onClose}
      title="New campaign"
      sub={`${reach.length} ${reach.length === 1 ? 'user gets' : 'users get'} this.${capped.length ? ` ${capped.length} skipped by the weekly cap.` : ''}`}
      onSubmit={() => {
        const r = sendCampaign({ title, body, audience, kind: offer, value, itemId: offer === 'item' ? itemId : undefined, days: Math.max(1, Number(days) || 14) }, me(s)?.name ?? 'Admin')
        toast(r.msg, { tone: r.ok ? 'success' : 'danger' })
        if (r.ok) onClose()
      }}
      footer={<><div className="a-grow" /><Button onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" icon={<Send />} disabled={!reach.length || (needsRef && !ref)}>Send to {reach.length}</Button></>}
    >
      <Field label="Audience" htmlFor="c-aud">
        <select id="c-aud" className="a-select" value={kind} onChange={(e) => { setKind(e.target.value as AudienceKind); setRef('') }}>
          {(Object.keys(AUDIENCES) as AudienceKind[]).map((k) => <option key={k} value={k}>{AUDIENCES[k]}</option>)}
        </select>
      </Field>
      {needsRef && (
        <Field label={kind === 'tier' ? 'Tier' : kind === 'diet' ? 'Diet' : 'Category'} htmlFor="c-ref">
          <select id="c-ref" className="a-select" value={ref} onChange={(e) => setRef(e.target.value)}>
            <option value="">Choose one</option>
            {refs.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Field>
      )}
      <Field label="Offer" full>
        <Tabs label="Offer" value={offer} onChange={setOffer} items={[{ value: 'percent', label: 'Percent off' }, { value: 'flat', label: 'Amount off' }, { value: 'item', label: 'Free dish' }]} />
      </Field>
      {offer === 'percent' && <Field label="Percent off" htmlFor="c-pct"><input id="c-pct" className="a-input" type="number" min={1} max={100} value={pct} onChange={(e) => setPct(e.target.value)} /></Field>}
      {offer === 'flat' && <Field label="Amount off" htmlFor="c-flat"><MoneyInput id="c-flat" value={flat} onChange={setFlat} symbol={symbolFor(s)} /></Field>}
      {offer === 'item' && (
        <Field label="Free dish" htmlFor="c-item">
          <select id="c-item" className="a-select" value={itemId} onChange={(e) => setItemId(e.target.value)}>
            <option value="">Choose one</option>
            {s.menu.filter((m) => m.available).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </Field>
      )}
      <Field label="Valid for, days" htmlFor="c-days"><input id="c-days" className="a-input" type="number" min={1} max={90} value={days} onChange={(e) => setDays(e.target.value)} /></Field>
      <Field label="Title" full htmlFor="c-title" help="Shown in the offers inbox and as the email subject.">
        <input id="c-title" className="a-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="We miss you, momo is on us" required />
      </Field>
      <Field label="Message" full htmlFor="c-body">
        <textarea id="c-body" className="a-input" rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Come back this week and show this code when you pay." />
      </Field>
    </Dialog>
  )
}
