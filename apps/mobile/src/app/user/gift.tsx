import { useState } from 'react'
import { Share, View } from 'react-native'
import { Send, Share2 } from '@/components/icons'
import { money, sendGift } from '@resto/core'
import { radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Banner, Button, Card, Field, Input, Section, SlideAction, Stepper, T, toast } from '@/components'
import { useUser } from '@/lib/session'
import { UserScreen } from '@/views/user/head'

export default function GiftScreen() {
  const { s, user } = useUser()
  const { c } = useTheme()
  const [email, setEmail] = useState('')
  const [points, setPoints] = useState(() => Math.max(50, Math.min(100, user?.points ?? 50)))
  const [note, setNote] = useState('')
  if (!user) return null
  const send = () => {
    const r = sendGift(email, points, note.trim())
    if (!r.ok) return toast(r.msg, { tone: 'danger' })
    toast(r.msg)
    setEmail('')
    setNote('')
  }
  const invite = () => Share.share({ message: `Eat at ${s.settings.restaurant} with me. Sign up in the Puzzles app with my code ${user.referralCode} and we both get ${s.loyalty.referral} points after your first visit.` }).catch(() => {})
  return (
    <UserScreen back title="Gifts and referrals">
      <Section title="Send a gift">
        <Card title="Turn points into a voucher" sub={`One point is worth ${money(s, 100)}. They get the voucher by email and can use it on any bill.`}>
          <View style={{ gap: 16, marginTop: 16 }}>
            <Field label="Their email">
              <Input value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} placeholder="friend@example.com" accessibilityLabel="Their email" />
            </Field>
            <Field label="Points to give" help={`${money(s, points * 100)} voucher. You have ${user.points} points.`}>
              <Stepper label="Points to give" value={points} min={50} max={Math.max(50, user.points)} onChange={setPoints} />
            </Field>
            <Field label="Message">
              <Input value={note} onChangeText={setNote} placeholder="Happy birthday. The jhol momo is on me." accessibilityLabel="Message" />
            </Field>
            <SlideAction height={64} icon={Send} label="Slide to send the gift" doneLabel="Gift sent" disabled={!email || user.points < 50} disabledLabel={user.points < 50 ? 'Earn 50 points first' : 'Add their email first'} onCommit={send} />
            {user.points < 50 ? <Banner body="Gifts start at 50 points. Earn a few more first." /> : null}
          </View>
        </Card>
      </Section>
      <Section title="Invite a friend">
        <View style={{ alignItems: 'center', gap: 12, padding: 24, borderRadius: radius.md, backgroundColor: c['accent-soft'] }}>
          <T v="bodyS" c="accent-ink">Your code</T>
          <T v="displayM" c="accent-ink" style={{ letterSpacing: 4 }} selectable>{user.referralCode}</T>
          <T v="bodyS" align="center">You both get {s.loyalty.referral} points after their first paid visit.</T>
          <Button variant="primary" label="Share your code" icon={(p) => <Share2 {...p} />} onPress={invite} />
        </View>
      </Section>
    </UserScreen>
  )
}
