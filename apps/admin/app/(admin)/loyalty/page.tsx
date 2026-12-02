'use client'

import { useState } from 'react'
import { Gift, Plus } from 'lucide-react'
import { ART, findMember, isOwner, me, setLoyalty, useStore, userBonus, WEEKDAYS, type Art as ArtName, type Challenge, type Loyalty, type Reward, type Tier } from '@resto/core'
import { Art, Button, Card, Field, PageHead, toast } from '@/components/ui'
import { OwnerOnly } from '@/components/bits'
import { EditDialog, type Edit } from '@/components/edit-dialog'

const num = (v = '') => Math.max(0, Number(v.replace(/[^0-9.]/g, '')) || 0)
const slug = (p: string) => `${p}-${Date.now().toString(36)}`
const cap = (a: string) => a[0]!.toUpperCase() + a.slice(1)

export default function LoyaltyPage() {
  const s = useStore()
  const [edit, setEdit] = useState<Edit>()
  if (!isOwner(s)) return <OwnerOnly title="Loyalty" />
  const L = s.loyalty
  const put = (patch: Partial<Loyalty>) => {
    setLoyalty(patch)
    toast('Saved. Users see it straight away.', { tone: 'success' })
  }
  const items = s.menu.map((m) => ({ value: m.name, label: m.name }))
  const tierEdit = (t?: Tier): Edit => ({
    title: t ? t.name : 'New tier',
    fields: [{ key: 'name', label: 'Name' }, { key: 'from', label: 'From lifetime points', type: 'number' }, { key: 'rate', label: 'Points multiplier', type: 'number', help: '1.25 earns a quarter more than Regular.' }],
    values: { name: t?.name ?? '', from: String(t?.from ?? ''), rate: String(t?.rate ?? 1) },
    save: (v) => put({ tiers: [...L.tiers.filter((x) => x.id !== t?.id), { id: t?.id ?? slug('tier'), name: v.name!.trim(), from: num(v.from), rate: num(v.rate) || 1 }].sort((a, b) => a.from - b.from) }),
    remove: t && t.from > 0 ? () => put({ tiers: L.tiers.filter((x) => x.id !== t.id) }) : undefined,
  })
  const rewardEdit = (r?: Reward): Edit => ({
    title: r ? r.name : 'New reward',
    fields: [
      { key: 'name', label: 'Name' },
      { key: 'points', label: 'Points', type: 'number' },
      { key: 'kind', label: 'What they get', type: 'select', options: [{ value: 'item', label: 'A free dish' }, { value: 'percent', label: 'Percent off a bill' }, { value: 'flat', label: 'Amount off a bill' }] },
      { key: 'itemName', label: 'Free dish', type: 'select', options: items, help: 'Only for a free dish.' },
      { key: 'value', label: 'Percent or amount', type: 'number', help: '10 for 10% off, or 500 for रू 500 off.' },
      { key: 'art', label: 'Drawing', type: 'select', options: Object.keys(ART).map((a) => ({ value: a, label: cap(a) })) },
    ],
    values: { name: r?.name ?? '', points: String(r?.points ?? ''), kind: r?.kind ?? 'item', itemName: r?.itemName ?? '', value: r && r.kind !== 'item' ? String(r.value / 100) : '', art: r?.art ?? 'plate' },
    save: (v) => put({ rewards: [...L.rewards.filter((x) => x.id !== r?.id), { id: r?.id ?? slug('rw'), name: v.name!.trim(), points: num(v.points), kind: v.kind as Reward['kind'], value: v.kind === 'item' ? 0 : Math.round(num(v.value) * 100), itemName: v.kind === 'item' ? v.itemName : undefined, art: v.art || 'plate' }].sort((a, b) => a.points - b.points) }),
    remove: r ? () => put({ rewards: L.rewards.filter((x) => x.id !== r.id) }) : undefined,
  })
  const challengeEdit = (ch?: Challenge): Edit => ({
    title: ch ? ch.title : 'New challenge',
    fields: [
      { key: 'title', label: 'Title' },
      { key: 'body', label: 'What to do' },
      { key: 'kind', label: 'Counts', type: 'select', options: [{ value: 'visits', label: 'Visits this month' }, { value: 'category', label: 'Dishes from a category' }, { value: 'item', label: 'One dish' }] },
      { key: 'ref', label: 'Category or dish', type: 'select', options: [...s.categories.map((c) => ({ value: c.id, label: `Category: ${c.name}` })), ...items], help: 'Not needed for visits.' },
      { key: 'target', label: 'How many', type: 'number' },
      { key: 'bonus', label: 'Bonus points', type: 'number' },
    ],
    values: { title: ch?.title ?? '', body: ch?.body ?? '', kind: ch?.kind ?? 'visits', ref: ch?.ref ?? '', target: String(ch?.target ?? 3), bonus: String(ch?.bonus ?? 20) },
    save: (v) => put({ challenges: [...L.challenges.filter((x) => x.id !== ch?.id), { id: ch?.id ?? slug('ch'), title: v.title!.trim(), body: (v.body ?? '').trim(), kind: v.kind as Challenge['kind'], ref: v.kind === 'visits' ? undefined : v.ref, target: Math.max(1, num(v.target)), bonus: num(v.bonus) }] }),
    remove: ch ? () => put({ challenges: L.challenges.filter((x) => x.id !== ch.id) }) : undefined,
  })
  const one = (title: string, value: number, save: (n: number) => void): Edit => ({ title, fields: [{ key: 'n', label: 'Points', type: 'number' }], values: { n: String(value) }, save: (v) => save(num(v.n)) })

  return (
    <div className="a-page">
      <PageHead title="Loyalty" sub="Rewards, tiers, challenges and earn rules. Every change applies to every user at once." />
      <div className="a-grid">
        <div className="a-span-6 a-stack" style={{ gap: 24 }}>
          <Card title="Earn rules">
            <div className="a-list">
              <div className="a-list-row"><span className="a-grow">Points per {s.settings.currency === 'INR' ? '₹' : 'रू'} 100, set in settings</span><strong>{s.settings.pointsPer100}</strong></div>
              <button type="button" className="a-list-row" onClick={() => setEdit(one('Welcome points', L.welcome, (n) => put({ welcome: n })))}><span className="a-grow">Welcome points</span><strong>{L.welcome}</strong></button>
              <button type="button" className="a-list-row" onClick={() => setEdit(one('Referral points', L.referral, (n) => put({ referral: n })))}><span className="a-grow">Referral points, each side</span><strong>{L.referral}</strong></button>
              <button type="button" className="a-list-row" onClick={() => setEdit({ title: 'Weekly streak', fields: [{ key: 'w', label: 'Weeks in a row', type: 'number' }, { key: 'b', label: 'Bonus points', type: 'number' }], values: { w: String(L.streak.weeks), b: String(L.streak.bonus) }, save: (v) => put({ streak: { weeks: Math.round(num(v.w)), bonus: num(v.b) } }) })}><span className="a-grow">Weekly streak bonus</span><strong>{L.streak.weeks ? `${L.streak.bonus} every ${L.streak.weeks} weeks` : 'Off'}</strong></button>
            </div>
            <Field label="Double points on" full>
              <div className="a-row-s a-wrap" role="group" aria-label="Double points days">
                {WEEKDAYS.map((d, i) => <button key={d} type="button" className="m-chip" aria-pressed={L.doubleDays.includes(i)} onClick={() => put({ doubleDays: L.doubleDays.includes(i) ? L.doubleDays.filter((x) => x !== i) : [...L.doubleDays, i].sort() })}>{d.slice(0, 3)}</button>)}
              </div>
            </Field>
          </Card>
          <Card title="Tiers" action={<Button size="xs" icon={<Plus />} onClick={() => setEdit(tierEdit())}>Add</Button>}>
            <div className="a-list">
              {[...L.tiers].sort((a, b) => a.from - b.from).map((t) => (
                <button key={t.id} type="button" className="a-list-row" onClick={() => setEdit(tierEdit(t))}>
                  <div className="a-cell-main a-grow"><strong>{t.name}</strong><span className="a-small a-muted">{t.from ? `From ${t.from} lifetime points` : 'Everyone starts here'}</span></div>
                  <span>{t.rate}×</span>
                </button>
              ))}
            </div>
          </Card>
          <Bonus />
        </div>
        <div className="a-span-6 a-stack" style={{ gap: 24 }}>
          <Card title="Rewards" action={<Button size="xs" icon={<Plus />} onClick={() => setEdit(rewardEdit())}>Add</Button>}>
            <div className="a-list">
              {[...L.rewards].sort((a, b) => a.points - b.points).map((r) => (
                <button key={r.id} type="button" className="a-list-row" onClick={() => setEdit(rewardEdit(r))}>
                  <span className="a-item-thumb t-butter"><Art name={r.art as ArtName} /></span>
                  <span className="a-grow">{r.name}</span>
                  <strong>{r.points}</strong>
                </button>
              ))}
            </div>
          </Card>
          <Card title="Monthly challenges" action={<Button size="xs" icon={<Plus />} onClick={() => setEdit(challengeEdit())}>Add</Button>}>
            <div className="a-list">
              {L.challenges.map((ch) => (
                <button key={ch.id} type="button" className="a-list-row" onClick={() => setEdit(challengeEdit(ch))}>
                  <div className="a-cell-main a-grow"><strong>{ch.title}</strong><span className="a-small a-muted">{ch.body}</span></div>
                  <span>+{ch.bonus}</span>
                </button>
              ))}
              {!L.challenges.length && <p className="a-muted">No challenges. Add one to give users a reason to come back this month.</p>}
            </div>
          </Card>
        </div>
      </div>
      <EditDialog edit={edit} onClose={() => setEdit(undefined)} />
    </div>
  )
}

function Bonus() {
  const s = useStore()
  const [q, setQ] = useState('')
  const [pts, setPts] = useState('')
  const [why, setWhy] = useState('')
  const u = findMember(s, q)
  return (
    <Card title="Bonus points" sub="The user sees the reason in their points history.">
      <form
        className="a-stack-s"
        style={{ gap: 12 }}
        onSubmit={(e) => {
          e.preventDefault()
          if (!u) return
          const r = userBonus(u.id, Number(pts) || 0, why, me(s)?.name ?? 'Owner')
          toast(r.msg, { tone: r.ok ? 'success' : 'danger' })
          if (r.ok) {
            setPts('')
            setWhy('')
          }
        }}
      >
        <Field label="Member" htmlFor="b-q" help={q && !u ? 'No member matches.' : u ? `${u.name || u.email}, ${u.points} points` : 'Email, username or referral code.'}>
          <input id="b-q" className="a-input" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} placeholder="aarati" />
        </Field>
        <Field label="Points" htmlFor="b-pts"><input id="b-pts" className="a-input" type="number" value={pts} onChange={(e) => setPts(e.target.value)} placeholder="50" /></Field>
        <Field label="Reason" htmlFor="b-why"><input id="b-why" className="a-input" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Sorry about the wait on Friday" /></Field>
        <div><Button type="submit" variant="primary" icon={<Gift />} disabled={!u}>Give points</Button></div>
      </form>
    </Card>
  )
}
