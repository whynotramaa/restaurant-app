import { useEffect } from 'react'
import { View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake'
import { nextReward, tierOf } from '@resto/core'
import { radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Screen, T } from '@/components'
import { MemberCard } from '@/views/user/member'
import { useUser } from '@/lib/session'
import { useLayout } from '@/lib/hooks'

export default function MemberCardScreen() {
  const { s, user } = useUser()
  const { c } = useTheme()
  const { width, gutter } = useLayout()
  useEffect(() => {
    activateKeepAwakeAsync('member-card').catch(() => {})
    return () => {
      deactivateKeepAwake('member-card')
    }
  }, [])
  if (!user) return null
  const reward = nextReward(s, user)
  const { tier } = tierOf(s, user)
  const p = Math.min(1, user.points / Math.max(reward.points, 1))
  const qr = Math.min(240, width - gutter * 2 - 96)
  return (
    <Screen back title="Your card" sub="Show it when you pay.">
      <View style={{ alignItems: 'center', gap: 8 }}>
        <MemberCard width={width - gutter * 2} name={user.name} handle={user.username} points={user.points} tier={tier.name} tierId={tier.id} progress={p} foot={reward.points - user.points > 0 ? `${reward.points - user.points} to ${reward.name.toLowerCase()}` : `${reward.name} is ready`} />
        <T v="caption" c="ink-faint">Drag the card to catch the light</T>
      </View>
      <View style={{ borderRadius: radius.lg, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, overflow: 'hidden' }}>
        <View style={{ alignItems: 'center', paddingTop: 24, paddingBottom: 8 }}>
          <View style={{ padding: 18, borderRadius: radius.md, backgroundColor: '#ffffff' }} accessible accessibilityRole="image" accessibilityLabel={`Member QR code for ${user.name}`}>
            <QRCode value={`puzzles:member:${user.id}`} size={qr} color="#000000" backgroundColor="#ffffff" ecl="M" />
          </View>
        </View>
        <T v="bodyS" c="ink-muted" align="center" style={{ paddingHorizontal: 24, paddingBottom: 18 }}>Staff scan this to add points or use a reward.</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, borderTopWidth: 1, borderTopColor: c.line, borderStyle: 'dashed' }}>
          <T v="caption" c="ink-muted">Referral code</T>
          <T v="numeric" selectable style={{ letterSpacing: 3 }}>{user.referralCode}</T>
        </View>
      </View>
    </Screen>
  )
}
