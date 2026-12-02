import { useState } from 'react'
import { View } from 'react-native'
import { Megaphone, Send } from '@/components/icons'
import { audienceLabel, audienceOf, AUDIENCES, CAMPAIGN_GAP_DAYS, DIETS, fmtDate, me, offerValue, sendCampaign, toPaisa, useStore, type AudienceKind, type DinerDiet, type OfferKind } from '@resto/core'
import { Banner, Button, Card, Empty, Field, Input, ListCard, MoneyInput, Row, Screen, Segmented, Select, Sheet, Stepper, T, toast } from '@/components'

export default function Campaigns() {
  const s = useStore()
  const [open, setOpen] = useState(false)
  return (
    <Screen title="Campaigns" back="More" sub={`To opted-in users, at most one every ${CAMPAIGN_GAP_DAYS} days.`} actions={<Button variant="primary" label="New" icon={(p) => <Send {...p} />} onPress={() => setOpen(true)} />}>
      {s.campaigns.length ? (
        <ListCard>
          {s.campaigns.map((cp, i) => (
            <Row key={cp.id} last={i === s.campaigns.length - 1} title={cp.title} sub={`${audienceLabel(s, cp.audience)} · ${offerValue(s, cp)} · ${fmtDate(cp.at)} by ${cp.by}`} right={<T v="numeric" tabular>{cp.reached}</T>} />
          ))}
        </ListCard>
      ) : (
        <Card>
          <Empty icon={(p) => <Megaphone {...p} />} title="No campaigns yet" body="Pick an audience, attach an offer, and send it to their offers inbox, email and phone." action={<Button variant="primary" label="New campaign" onPress={() => setOpen(true)} />} />
        </Card>
      )}
      <NewCampaign open={open} onClose={() => setOpen(false)} />
    </Screen>
  )
}

function NewCampaign({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore()
  const [kind, setKind] = useState<AudienceKind>('recent')
  const [ref, setRef] = useState<string>()
  const [offer, setOffer] = useState<OfferKind>('percent')
  const [pct, setPct] = useState(10)
  const [flat, setFlat] = useState('')
  const [itemId, setItemId] = useState<string>()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [days, setDays] = useState(14)
  const needsRef = kind === 'tier' || kind === 'diet' || kind === 'likes'
  const refs = kind === 'tier' ? s.loyalty.tiers.map((t) => ({ value: t.id, label: t.name })) : kind === 'diet' ? (Object.keys(DIETS) as DinerDiet[]).map((d) => ({ value: d, label: DIETS[d] })) : s.categories.map((c) => ({ value: c.id, label: c.name }))
  const audience = { kind, ref: needsRef ? ref : undefined }
  const { reach, capped } = audienceOf(s, audience)
  const value = offer === 'percent' ? pct * 100 : offer === 'flat' ? toPaisa(flat) : 0
  const send = () => {
    const r = sendCampaign({ title, body, audience, kind: offer, value, itemId: offer === 'item' ? itemId : undefined, days }, me(s)?.name ?? 'Admin')
    toast(r.msg, { tone: r.ok ? 'success' : 'danger' })
    if (!r.ok) return
    setTitle('')
    setBody('')
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="New campaign" footer={<Button block size="lg" variant="primary" label={`Send to ${reach.length}`} disabled={!reach.length || (needsRef && !ref) || !title.trim() || (offer === 'flat' && !(value > 0)) || (offer === 'item' && !itemId)} onPress={send} />}>
      <Field label="Who gets it">
        <Select label="Audience" value={kind} options={(Object.keys(AUDIENCES) as AudienceKind[]).map((k) => ({ value: k, label: AUDIENCES[k] }))} onChange={(k) => { setKind(k); setRef(undefined) }} />
      </Field>
      {needsRef ? (
        <Field label={kind === 'tier' ? 'Tier' : kind === 'diet' ? 'Diet' : 'Category'}>
          <Select label="Which one" value={ref} options={refs} onChange={setRef} />
        </Field>
      ) : null}
      <Banner body={`${reach.length} ${reach.length === 1 ? 'user' : 'users'} get this.${capped.length ? ` ${capped.length} skipped, they had a campaign in the last ${CAMPAIGN_GAP_DAYS} days.` : ''}`} />
      <Field label="Offer">
        <Segmented block label="Offer" value={offer} onChange={setOffer} items={[{ value: 'percent', label: 'Percent' }, { value: 'flat', label: 'Amount' }, { value: 'item', label: 'Free dish' }]} />
      </Field>
      {offer === 'percent' ? <Field label="Percent off"><Stepper label="Percent off" value={pct} min={5} max={50} onChange={setPct} /></Field> : null}
      {offer === 'flat' ? <Field label="Amount off"><MoneyInput label="Amount off" value={flat} onChange={setFlat} symbol={s.settings.currency === 'INR' ? '₹' : 'रू'} /></Field> : null}
      {offer === 'item' ? <Field label="Free dish"><Select label="Free dish" value={itemId} options={s.menu.filter((m) => m.available).map((m) => ({ value: m.id, label: m.name }))} onChange={setItemId} /></Field> : null}
      <Field label="Title" help="Shown in the offers inbox and the email subject.">
        <Input value={title} onChangeText={setTitle} placeholder="We miss you, momo is on us" accessibilityLabel="Title" />
      </Field>
      <Field label="Message">
        <Input multiline value={body} onChangeText={setBody} placeholder="Come back this week and show this code when you pay." accessibilityLabel="Message" />
      </Field>
      <Field label="Valid for, days">
        <Stepper label="Valid for, days" value={days} min={1} max={90} onChange={setDays} />
      </Field>
      <View style={{ height: 4 }} />
    </Sheet>
  )
}
