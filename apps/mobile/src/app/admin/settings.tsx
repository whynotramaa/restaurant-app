import { useState } from 'react'
import { View } from 'react-native'
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { Download, RotateCcw, Save } from '@/components/icons'
import { getState, resetDemo, updateSettings, type Settings } from '@resto/core'
import { Banner, Button, Card, ConfirmSheet, Field, Input, Screen, Segmented, Select, T, toast } from '@/components'
import { OwnerOnly } from '@/components/admin'
import { useMe } from '@/lib/session'
import { useChanged } from '@/lib/hooks'

const nums = (st: Settings) => ({ sc: String(st.serviceChargeBps / 100), disc: String(st.discountLimitBps / 100), att: String(st.attemptLimit), rem: String(st.payableReminderDays), pts: String(st.pointsPer100) })
const clean = (t: string) => t.replace(/[^0-9.]/g, '')
const hhmm = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo))

export default function SettingsPage() {
  const { s, owner } = useMe()
  const [f, setF] = useState<Settings>(s.settings)
  const [n, setN] = useState(nums(s.settings))
  const [resetting, setResetting] = useState(false)
  const fresh = useChanged(s.settings)
  if (fresh) {
    setF(s.settings)
    setN(nums(s.settings))
  }
  if (!owner) return <OwnerOnly title="Settings" />
  const next: Settings = { ...f, serviceChargeBps: Math.round(clamp(Number(n.sc), 0, 25) * 100), discountLimitBps: Math.round(clamp(Number(n.disc), 0, 100) * 100), attemptLimit: clamp(Number(n.att), 3, 10), payableReminderDays: clamp(Number(n.rem), 0, 30), pointsPer100: Math.max(0, Number(n.pts) || 0) }
  const dirty = JSON.stringify(next) !== JSON.stringify(s.settings)
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setF({ ...f, [k]: v })
  const sym = f.currency === 'INR' ? '₹' : 'रू'
  const hoursOk = hhmm(f.opensAt) && hhmm(f.closesAt) && f.opensAt < f.closesAt
  const valid = !!f.restaurant.trim() && !!f.outlet.trim() && hoursOk

  const exportAll = async () => {
    try {
      const file = new File(Paths.cache, `puzzles-export-${new Date().toISOString().slice(0, 10)}.json`)
      file.create({ overwrite: true })
      file.write(JSON.stringify({ ...getState(), session: undefined }, null, 2))
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' })
      else toast('Sharing is not available on this device.', { tone: 'danger' })
    } catch {
      toast('The file could not be written. Free some space and try again.', { tone: 'danger' })
    }
  }

  return (
    <Screen
      back="More"
      title="Settings"
      sub="Outlet details, money rules and the limits admins work within. Only you can change these."
      footer={
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Button variant="ghost" label="Discard changes" disabled={!dirty} onPress={() => { setF(s.settings); setN(nums(s.settings)) }} block />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              variant="primary"
              label="Save settings"
              icon={(p) => <Save {...p} />}
              disabled={!dirty || !valid}
              block
              onPress={() => {
                updateSettings(next)
                toast('Settings saved. Every screen picks them up now.')
              }}
            />
          </View>
        </View>
      }
    >
      <Card title="Outlet" sub="Shown on bills, receipts and guest pages">
        <View style={{ gap: 16 }}>
          <Banner body="Logo upload is not available on the phone yet. Change the logo on the web dashboard." />
          <Field label="Restaurant name">
            <Input value={f.restaurant} onChangeText={(t) => set('restaurant', t)} accessibilityLabel="Restaurant name" />
          </Field>
          <Field label="Outlet name">
            <Input value={f.outlet} onChangeText={(t) => set('outlet', t)} accessibilityLabel="Outlet name" />
          </Field>
          <Field label="Address">
            <Input value={f.address} onChangeText={(t) => set('address', t)} accessibilityLabel="Address" />
          </Field>
          <Field label="Phone">
            <Input value={f.phone} onChangeText={(t) => set('phone', t)} keyboardType="phone-pad" accessibilityLabel="Phone" />
          </Field>
          <Field label="Email">
            <Input value={f.email} onChangeText={(t) => set('email', t)} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} accessibilityLabel="Email" />
          </Field>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Field label="Opens at" help="24-hour, like 09:00" error={hhmm(f.opensAt) ? undefined : 'Use 24-hour time, like 09:00.'}>
                <Input value={f.opensAt} onChangeText={(t) => set('opensAt', t)} placeholder="09:00" keyboardType="numbers-and-punctuation" maxLength={5} accessibilityLabel="Opens at" />
              </Field>
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Closes at" help="24-hour, like 22:00" error={!hhmm(f.closesAt) ? 'Use 24-hour time, like 22:00.' : hhmm(f.opensAt) && f.closesAt <= f.opensAt ? 'Closing must be after opening.' : undefined}>
                <Input value={f.closesAt} onChangeText={(t) => set('closesAt', t)} placeholder="22:00" keyboardType="numbers-and-punctuation" maxLength={5} accessibilityLabel="Closes at" />
              </Field>
            </View>
          </View>
          <Field label="Time zone">
            <Select label="Time zone" value={f.timezone} onChange={(v) => set('timezone', v)} options={[{ value: 'Asia/Kathmandu', label: 'Kathmandu, UTC+5:45' }, { value: 'Asia/Kolkata', label: 'India, UTC+5:30' }]} />
          </Field>
        </View>
      </Card>

      <Card title="Guest ordering" sub="How guests join a table from the QR code">
        <View style={{ gap: 16 }}>
          <Field label="Session code length">
            <Segmented label="Session code length" block value={String(f.codeLength) as '4' | '6'} onChange={(v) => set('codeLength', Number(v))} items={[{ value: '4', label: '4 digits' }, { value: '6', label: '6 digits' }]} />
          </Field>
          <Field label="Wrong tries before a block" help="Staff get an alert when a phone is blocked.">
            <Input value={n.att} onChangeText={(t) => setN({ ...n, att: clean(t) })} keyboardType="number-pad" accessibilityLabel="Wrong tries before a block" />
          </Field>
        </View>
      </Card>

      <Card title="Money" sub="Applies to every new bill">
        <View style={{ gap: 16 }}>
          <Field label="Currency">
            <Segmented label="Currency" block value={f.currency} onChange={(v) => set('currency', v)} items={[{ value: 'NPR', label: 'NPR रू' }, { value: 'INR', label: 'INR ₹' }]} />
          </Field>
          <Field label="Service charge, %" help="Dine-in only.">
            <Input value={n.sc} onChangeText={(t) => setN({ ...n, sc: clean(t) })} keyboardType="decimal-pad" accessibilityLabel="Service charge percent" />
          </Field>
          <Field label="Round totals to">
            <Select label="Round totals to" value={String(f.roundTo)} onChange={(v) => set('roundTo', Number(v))} options={[{ value: '1', label: 'No rounding' }, { value: '100', label: 'Nearest 1' }, { value: '500', label: 'Nearest 5' }, { value: '1000', label: 'Nearest 10' }]} />
          </Field>
          <Field label="Tax rate, %" help="Tax is not handled yet. Bills carry no tax line.">
            <Input value="0" editable={false} accessibilityLabel="Tax rate percent" />
          </Field>
        </View>
      </Card>

      <Card title="Limits for admins" sub="Above these, admins send you a request instead">
        <View style={{ gap: 16 }}>
          <Field label="Largest discount, %">
            <Input value={n.disc} onChangeText={(t) => setN({ ...n, disc: clean(t) })} keyboardType="decimal-pad" accessibilityLabel="Largest discount percent" />
          </Field>
          <Field label="Alert on ratings at or below">
            <Segmented label="Alert on ratings at or below" block value={String(f.lowRatingThreshold) as '1' | '2' | '3'} onChange={(v) => set('lowRatingThreshold', Number(v))} items={[{ value: '1', label: '1 star' }, { value: '2', label: '2 stars' }, { value: '3', label: '3 stars' }]} />
          </Field>
          <Field label="Remind before bills are due, days">
            <Input value={n.rem} onChangeText={(t) => setN({ ...n, rem: clean(t) })} keyboardType="number-pad" accessibilityLabel="Remind before bills are due, days" />
          </Field>
          <Field label={`Loyalty points per ${sym} 100`}>
            <Input value={n.pts} onChangeText={(t) => setN({ ...n, pts: clean(t) })} keyboardType="decimal-pad" accessibilityLabel="Loyalty points per 100" />
          </Field>
        </View>
      </Card>

      <Card title="Your data" sub="Everything Puzzles holds, in one file">
        <View style={{ gap: 12 }}>
          <Button label="Export all data" icon={(p) => <Download {...p} />} onPress={exportAll} block />
          <Button variant="danger" label="Reset demo data" icon={(p) => <RotateCcw {...p} />} onPress={() => setResetting(true)} block />
          <T v="bodyS" c="ink-muted">This is a demo. Data lives on this phone and resets each day so the numbers stay current.</T>
        </View>
      </Card>

      <ConfirmSheet
        open={resetting}
        onClose={() => setResetting(false)}
        title="Reset the demo data?"
        body="Every change made on this phone goes, and Puzzles goes back to the seeded menu, floor, bills and accounts. You stay signed in."
        confirm="Reset demo"
        danger
        onConfirm={() => {
          resetDemo()
          toast('Demo data reset.')
        }}
      />
    </Screen>
  )
}
