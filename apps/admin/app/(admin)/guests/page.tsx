'use client'

import { useEffect, useState } from 'react'
import { Search, Gift, Star, Users, Repeat, MessageSquareWarning, Download, Check } from 'lucide-react'
import { useStore, money, isOwner, giveBonus, resolveFeedback } from '@resto/core'
import { downloadCsv } from '@/lib/csv'
import { fmtDate, since } from '@resto/core'
import { PageHead, Button, Status, Empty, Dialog, Field, Tabs, Stat, Avatar, toast, tone } from '@/components/ui'
import type { Guest } from '@resto/core'

function Stars({ n }: { n: number }) {
  return (
    <span className="a-row-s" style={{ gap: 2 }} role="img" aria-label={`${n} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} aria-hidden="true" style={{ width: 14, height: 14, fill: i <= n ? 'var(--pop-butter)' : 'transparent', color: i <= n ? 'var(--pop-butter)' : 'var(--line-strong)' }} />
      ))}
    </span>
  )
}

export default function Guests() {
  const s = useStore()
  const owner = isOwner(s)
  const [view, setView] = useState<'guests' | 'feedback'>('guests')
  const [q, setQ] = useState('')
  const [bonus, setBonus] = useState<Guest | null>(null)
  const list = s.guests.filter((g) => `${g.name} ${g.email} ${g.phone ?? ''}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.lastVisit.localeCompare(a.lastVisit))
  const regulars = s.guests.filter((g) => g.tags.includes('Regular')).length
  const avg = s.feedback.length ? s.feedback.reduce((a, f) => a + f.rating, 0) / s.feedback.length : 0
  const low = s.feedback.filter((f) => f.rating <= s.settings.lowRatingThreshold && !f.resolved)

  return (
    <div className="a-page">
      <PageHead
        title="Guests"
        sub="Guests who signed in with their email on Puzzles' guest pages, their visits, loyalty points and what they told you."
        actions={
          owner && (
            <Button icon={<Download />} onClick={() => downloadCsv('puzzles-guests.csv', [['Name', 'Email', 'Phone', 'Visits', 'Spend', 'Points', 'Last visit', 'Marketing consent'], ...s.guests.map((g) => [g.name, g.email, g.phone ?? '', g.visits, g.spend / 100, g.points, g.lastVisit.slice(0, 10), g.consent ? 'Yes' : 'No'])])}>
              Export guests
            </Button>
          )
        }
      />
      <div className="a-grid">
        <div className="a-span-3">
          <Stat label="Guests" value={s.guests.length} icon={<Users />} foot={<span>{s.guests.filter((g) => g.consent).length} agreed to emails</span>} />
        </div>
        <div className="a-span-3">
          <Stat label="Regulars" value={regulars} icon={<Repeat />} foot={<span>More than 15 visits</span>} />
        </div>
        <div className="a-span-3">
          <Stat label="Average rating" value={avg.toFixed(1)} icon={<Star />} foot={<span>From {s.feedback.length} {s.feedback.length === 1 ? 'review' : 'reviews'}</span>} />
        </div>
        <div className="a-span-3">
          <Stat label="Low ratings to answer" value={<span className={low.length ? 'a-danger' : ''}>{low.length}</span>} icon={<MessageSquareWarning />} foot={<span>{s.settings.lowRatingThreshold} stars or fewer</span>} />
        </div>
      </div>

      <div className="a-toolbar">
        <Tabs label="Guests" value={view} onChange={setView} items={[{ value: 'guests', label: 'Guests', count: s.guests.length }, { value: 'feedback', label: 'Feedback', count: s.feedback.length }]} />
        <div className="a-grow" />
        {view === 'guests' && (
          <div className="a-search">
            <Search aria-hidden="true" />
            <input className="a-input" placeholder="Name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search guests" />
          </div>
        )}
      </div>

      {view === 'guests' ? (
        <div className="a-card is-flush">
          {list.length === 0 ? (
            <Empty icon={<Users />} title="No guest matches." body={`Nothing matches “${q}”.`} />
          ) : (
            <div className="a-table-wrap">
              <table className="a-table">
                <thead>
                  <tr>
                    <th>Guest</th>
                    <th className="is-num">Visits</th>
                    <th className="is-num">Spend</th>
                    <th className="is-num">Points</th>
                    <th>Last visit</th>
                    <th>Notes</th>
                    {owner && <th className="is-actions"><span className="a-sr">Actions</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {list.map((g) => (
                    <tr key={g.id}>
                      <td>
                        <div className="a-row">
                          <Avatar name={g.name} />
                          <div className="a-cell-main">
                            <strong>{g.name}</strong>
                            <span>{g.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="is-num">{g.visits}</td>
                      <td className="is-num">{money(s, g.spend)}</td>
                      <td className="is-num a-strong">{g.points}</td>
                      <td className="a-muted">{since(g.lastVisit)}</td>
                      <td>
                        <div className="a-row-s a-wrap">
                          {g.tags.map((t) => (
                            <span key={t} className="m-pill" style={t === 'Nut allergy' ? { background: 'var(--danger-soft)', color: 'var(--danger)' } : undefined}>
                              {t}
                            </span>
                          ))}
                          {g.notes && <span className="a-small a-muted">{g.notes}</span>}
                        </div>
                      </td>
                      {owner && (
                        <td className="is-actions">
                          <Button size="xs" variant="ghost" icon={<Gift />} onClick={() => setBonus(g)}>
                            Give points
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="a-card is-flush">
          <div className="a-list">
            {s.feedback.map((f) => {
              const bad = f.rating <= s.settings.lowRatingThreshold
              return (
                <div key={f.id} className="a-list-row" style={{ alignItems: 'flex-start', paddingTop: 16, paddingBottom: 16 }}>
                  <div className="a-stack-s a-grow" style={{ gap: 8 }}>
                    <div className="a-row">
                      <Stars n={f.rating} />
                      <span className="a-small a-muted">
                        {f.guest} · Table {f.table} · {fmtDate(f.at)}
                      </span>
                    </div>
                    <p style={{ fontSize: 15, lineHeight: '22px' }}>“{f.comment}”</p>
                  </div>
                  {bad && (f.resolved ? <Status c={tone.success}>Answered</Status> : <Status c={tone.danger} live>Needs a reply</Status>)}
                  {bad && !f.resolved && (
                    <Button size="xs" icon={<Check />} onClick={() => { resolveFeedback(f.id); toast('Marked as answered.') }}>
                      Mark answered
                    </Button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      <BonusDialog g={bonus} onClose={() => setBonus(null)} />
    </div>
  )
}

function BonusDialog({ g, onClose }: { g: Guest | null; onClose: () => void }) {
  const [points, setPoints] = useState('100')
  const [reason, setReason] = useState('')
  useEffect(() => {
    if (g) {
      setPoints('100')
      setReason('')
    }
  }, [g])
  return (
    <Dialog
      open={!!g}
      onClose={onClose}
      title={`Give points to ${g?.name}`}
      sub={`${g?.points} points now. Bonus points are logged with your name.`}
      onSubmit={() => {
        if (!g) return
        giveBonus(g.id, Number(points), reason)
        toast(`${points} points added for ${g.name}.`)
        onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!(Number(points) > 0) || !reason.trim()}>Give {points} {Number(points) === 1 ? 'point' : 'points'}</Button>
        </>
      }
    >
      <div className="a-form">
        <Field label="Points" htmlFor="bp-points">
          <input id="bp-points" className="a-input" type="number" min={1} value={points} onChange={(e) => setPoints(e.target.value)} autoFocus />
        </Field>
        <Field label="Reason" htmlFor="bp-reason">
          <input id="bp-reason" className="a-input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Tenth visit" />
        </Field>
      </div>
    </Dialog>
  )
}
