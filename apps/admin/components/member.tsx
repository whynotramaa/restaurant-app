'use client'

import { useState } from 'react'
import { UserPlus, X } from 'lucide-react'
import { applyOffer, findMember, linkMember, liveOffers, offerValue, tierOf, useStore, type Tab } from '@resto/core'
import { Avatar, Button, toast } from './ui'

export function Member({ t }: { t: Tab }) {
  const s = useStore()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const u = s.users.find((x) => x.id === t.userId)
  const done = t.status === 'paid' || t.kind !== 'bill'
  if (!u) {
    if (done) return null
    const hit = findMember(s, q)
    return open ? (
      <form
        className="a-stack-s"
        style={{ padding: '12px 0', borderTop: '1px solid var(--line)' }}
        onSubmit={(e) => {
          e.preventDefault()
          if (!hit) return
          linkMember(t.id, hit.id)
          toast('Member added. Points post when the bill is paid.', { tone: 'success' })
          setQ('')
          setOpen(false)
        }}
      >
        <label className="a-eyebrow" htmlFor="member-q">Member email, username, code or QR scan</label>
        <div className="a-row-s">
          <input id="member-q" className="a-input a-grow" autoFocus autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} placeholder="aarati@example.com" />
          <Button type="submit" variant="primary" disabled={!hit}>{hit ? `Add ${hit.name || hit.email}` : 'Add'}</Button>
        </div>
        <span className="a-help">{q.trim() && !hit ? 'No member matches. A USB scanner pointed at their app QR types it here.' : 'Points post to them when this bill is paid.'}</span>
      </form>
    ) : (
      <div style={{ padding: '12px 0', borderTop: '1px solid var(--line)' }}>
        <Button size="xs" icon={<UserPlus />} onClick={() => setOpen(true)}>Add a member</Button>
      </div>
    )
  }
  const offers = liveOffers(u)
  return (
    <div className="a-stack-s" style={{ padding: '12px 0', borderTop: '1px solid var(--line)', gap: 10 }}>
      <div className="a-row-s">
        <Avatar name={u.name || u.email} size={36} />
        <div className="a-cell-main a-grow">
          <strong>{u.name || u.email}</strong>
          <span className="a-small a-muted">{tierOf(s, u).tier.name} · {u.points} points{u.allergies.length ? ' · has allergies' : ''}</span>
        </div>
        {!done && <Button size="xs" variant="ghost" icon={<X />} aria-label="Remove member" onClick={() => linkMember(t.id, undefined)} />}
      </div>
      {!done && offers.map((o) => (
        <div key={o.id} className="a-between" style={{ padding: '8px 12px', borderRadius: 12, background: 'var(--surface-2)' }}>
          <div className="a-cell-main">
            <span>{o.title}</span>
            <span className="a-small a-muted">{offerValue(s, o)} · {o.code}</span>
          </div>
          <Button
            size="xs"
            variant="primary"
            disabled={!!t.discount}
            onClick={() => {
              const r = applyOffer(t.id, u.id, o.id)
              toast(r.msg, { tone: r.ok ? 'success' : 'danger' })
            }}
          >
            Apply
          </Button>
        </div>
      ))}
      {!done && offers.length > 0 && t.discount && <span className="a-small a-muted">Remove the current discount to apply an offer.</span>}
    </div>
  )
}
