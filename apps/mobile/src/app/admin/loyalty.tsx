import { useState } from 'react'
import { View } from 'react-native'
import { Gift, Plus } from '@/components/icons'
import { ART, findMember, me, setLoyalty, symbolFor, userBonus, WEEKDAYS, type Challenge, type Loyalty, type Reward, type Tier } from '@resto/core'
import { Art, Button, Card, Chip, Field, Input, ListCard, Row, Screen, Section, T, toast } from '@/components'
import { EditSheet, type Edit } from '@/views/admin/edit-sheet'
import { OwnerOnly } from '@/components/admin'
import { useMe } from '@/lib/session'


const num = (v: string) => Math.max(0, Number(v.replace(/[^0-9.]/g, '')) || 0)
const slug = (p: string) => `${p}-${Date.now().toString(36)}`

export default function LoyaltyPage() {
  const { s, owner } = useMe()
  const [edit, setEdit] = useState<Edit>()
  if (!owner) return <OwnerOnly title="Loyalty" />
  const L = s.loyalty
  const put = (patch: Partial<Loyalty>) => {
    setLoyalty(patch)
    toast('Saved. Users see it straight away.')
  }
  const items = s.menu.map((m) => ({ value: m.name, label: m.name }))

  const tierEdit = (t?: Tier): Edit => ({
    title: t ? t.name : 'New tier',
    fields: [{ key: 'name', label: 'Name' }, { key: 'from', label: 'From lifetime points', type: 'number' }, { key: 'rate', label: 'Points multiplier', type: 'number', help: '1.25 earns a quarter more than Regular.' }],
    values: { name: t?.name ?? '', from: String(t?.from ?? ''), rate: String(t?.rate ?? 1) },
    save: (v) => put({ tiers: [...L.tiers.filter((x) => x.id !== t?.id), { id: t?.id ?? slug('tier'), name: v.name!.trim(), from: num(v.from!), rate: num(v.rate!) || 1 }].sort((a, b) => a.from - b.from) }),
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
      { key: 'art', label: 'Drawing', type: 'select', options: Object.keys(ART).map((a) => ({ value: a, label: a[0]!.toUpperCase() + a.slice(1) })) },
    ],
    values: { name: r?.name ?? '', points: String(r?.points ?? ''), kind: r?.kind ?? 'item', itemName: r?.itemName ?? '', value: r ? String(r.kind === 'percent' ? r.value / 100 : r.value / 100) : '', art: r?.art ?? 'plate' },
    save: (v) => put({ rewards: [...L.rewards.filter((x) => x.id !== r?.id), { id: r?.id ?? slug('rw'), name: v.name!.trim(), points: num(v.points!), kind: v.kind as Reward['kind'], value: v.kind === 'item' ? 0 : Math.round(num(v.value!) * 100), itemName: v.kind === 'item' ? v.itemName : undefined, art: v.art! }].sort((a, b) => a.points - b.points) }),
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
    save: (v) => put({ challenges: [...L.challenges.filter((x) => x.id !== ch?.id), { id: ch?.id ?? slug('ch'), title: v.title!.trim(), body: v.body!.trim(), kind: v.kind as Challenge['kind'], ref: v.kind === 'visits' ? undefined : v.ref, target: Math.max(1, num(v.target!)), bonus: num(v.bonus!) }] }),
    remove: ch ? () => put({ challenges: L.challenges.filter((x) => x.id !== ch.id) }) : undefined,
  })

  return (
    <Screen title="Loyalty" back="More" sub="Rewards, tiers, challenges and earn rules.">
      <Section title="Earn rules">
        <Card>
          <View style={{ gap: 16 }}>
            <Row title={`Points per ${symbolFor(s)} 100`} sub="Set in settings" right={<T v="numeric">{s.settings.pointsPer100}</T>} />
            <Row title="Welcome points" right={<T v="numeric">{L.welcome}</T>} onPress={() => setEdit({ title: 'Welcome points', fields: [{ key: 'n', label: 'Points', type: 'number' }], values: { n: String(L.welcome) }, save: (v) => put({ welcome: num(v.n!) }) })} />
            <Row title="Weekly streak bonus" sub="Set weeks to 0 to turn it off" right={<T v="numeric">{L.streak.weeks ? `${L.streak.bonus} / ${L.streak.weeks} wk` : 'Off'}</T>} onPress={() => setEdit({ title: 'Weekly streak', fields: [{ key: 'w', label: 'Weeks in a row', type: 'number' }, { key: 'b', label: 'Bonus points', type: 'number' }], values: { w: String(L.streak.weeks), b: String(L.streak.bonus) }, save: (v) => put({ streak: { weeks: Math.round(num(v.w!)), bonus: num(v.b!) } }) })} />
            <Row title="Referral points, each side" last right={<T v="numeric">{L.referral}</T>} onPress={() => setEdit({ title: 'Referral points', fields: [{ key: 'n', label: 'Points', type: 'number' }], values: { n: String(L.referral) }, save: (v) => put({ referral: num(v.n!) }) })} />
            <Field label="Double points on">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {WEEKDAYS.map((d, i) => <Chip key={d} label={d.slice(0, 3)} selected={L.doubleDays.includes(i)} onPress={() => put({ doubleDays: L.doubleDays.includes(i) ? L.doubleDays.filter((x) => x !== i) : [...L.doubleDays, i].sort() })} />)}
              </View>
            </Field>
          </View>
        </Card>
      </Section>

      <Section title="Rewards" action={<Button size="sm" label="Add" icon={(p) => <Plus {...p} />} onPress={() => setEdit(rewardEdit())} />}>
        <ListCard>
          {[...L.rewards].sort((a, b) => a.points - b.points).map((r, i) => <Row key={r.id} last={i === L.rewards.length - 1} left={<Art name={r.art} size={40} />} title={r.name} sub={`${r.points} points`} onPress={() => setEdit(rewardEdit(r))} />)}
        </ListCard>
      </Section>

      <Section title="Tiers" action={<Button size="sm" label="Add" icon={(p) => <Plus {...p} />} onPress={() => setEdit(tierEdit())} />}>
        <ListCard>
          {[...L.tiers].sort((a, b) => a.from - b.from).map((t, i) => <Row key={t.id} last={i === L.tiers.length - 1} title={t.name} sub={t.from ? `From ${t.from} lifetime points` : 'Everyone starts here'} right={<T v="bodySM">{t.rate}×</T>} onPress={() => setEdit(tierEdit(t))} />)}
        </ListCard>
      </Section>

      <Section title="Monthly challenges" action={<Button size="sm" label="Add" icon={(p) => <Plus {...p} />} onPress={() => setEdit(challengeEdit())} />}>
        <ListCard>
          {L.challenges.length ? L.challenges.map((ch, i) => <Row key={ch.id} last={i === L.challenges.length - 1} title={ch.title} sub={`${ch.body} +${ch.bonus} points`} onPress={() => setEdit(challengeEdit(ch))} />) : <Row last title="No challenges" sub="Add one to give users a reason to come back this month." />}
        </ListCard>
      </Section>

      <Bonus />

      <EditSheet edit={edit} onClose={() => setEdit(undefined)} />
    </Screen>
  )
}

function Bonus() {
  const { s } = useMe()
  const [q, setQ] = useState('')
  const [pts, setPts] = useState('')
  const [why, setWhy] = useState('')
  const u = findMember(s, q)
  return (
    <Section title="Bonus points">
      <Card>
        <View style={{ gap: 16 }}>
          <Field label="Member" help={q && !u ? 'No member matches.' : u ? `${u.name || u.email}, ${u.points} points` : 'Email, username or referral code.'}>
            <Input value={q} onChangeText={setQ} autoCapitalize="none" autoCorrect={false} placeholder="aarati" accessibilityLabel="Member" />
          </Field>
          <Field label="Points">
            <Input value={pts} onChangeText={(t) => setPts(t.replace(/[^0-9-]/g, ''))} keyboardType="number-pad" placeholder="50" accessibilityLabel="Points" />
          </Field>
          <Field label="Reason" help="The user sees it in their points history.">
            <Input value={why} onChangeText={setWhy} placeholder="Sorry about the wait on Friday" accessibilityLabel="Reason" />
          </Field>
          <Button
            variant="primary"
            label="Give points"
            icon={(p) => <Gift {...p} />}
            disabled={!u}
            onPress={() => {
              const r = userBonus(u!.id, Number(pts) || 0, why, me(s)?.name ?? 'Owner')
              toast(r.msg, { tone: r.ok ? 'success' : 'danger' })
              if (r.ok) {
                setPts('')
                setWhy('')
              }
            }}
          />
        </View>
      </Card>
    </Section>
  )
}
