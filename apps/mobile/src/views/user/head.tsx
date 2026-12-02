import { useState, type ReactNode } from 'react'
import { View } from 'react-native'
import Animated, { Easing, FadeInDown } from 'react-native-reanimated'
import { router } from 'expo-router'
import { QrCode, Wallet } from '@/components/icons'
import { nextReward, tierOf, type State, type User } from '@resto/core'
import { useTheme } from '@/theme'
import { IconButton, Press, Screen, Sheet, T } from '@/components'
import { MemberCard } from './member'

export function WalletButton() {
  const [open, setOpen] = useState(false)
  const { c } = useTheme()
  return (
    <>
      <IconButton icon={(p) => <Wallet {...p} />} label="Wallet" onPress={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title="Wallet, coming soon">
        <View style={{ alignItems: 'center', gap: 16, paddingVertical: 8 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: c['accent-soft'], alignItems: 'center', justifyContent: 'center' }}>
            <Wallet size={32} color={c['accent-ink']} />
          </View>
          <T v="body" c="ink-muted" align="center">Add money once, then pay at the table, at the counter, or before you pick up. It is not live yet, so nothing can be added today.</T>
        </View>
      </Sheet>
    </>
  )
}

export function UserScreen({ title, sub, children, eyebrow, back, footer }: { title?: string; sub?: string; children: ReactNode; eyebrow?: string; back?: boolean; footer?: ReactNode }) {
  return (
    <Screen title={title} sub={sub} eyebrow={eyebrow} back={back} footer={footer} actions={<WalletButton />}>
      <Animated.View entering={FadeInDown.duration(260).easing(Easing.bezier(0.23, 1, 0.32, 1))} style={{ gap: 24 }}>
        {children}
      </Animated.View>
    </Screen>
  )
}

export function PointsCard({ s, user, onPress }: { s: State; user: User; onPress?: () => void }) {
  const [w, setW] = useState(0)
  const reward = nextReward(s, user)
  const { tier } = tierOf(s, user)
  const short = Math.max(reward.points - user.points, 0)
  const p = Math.min(1, user.points / Math.max(reward.points, 1))
  return (
    <Press onPress={onPress} disabled={!onPress} scale={0.97} onLayout={(e) => setW(e.nativeEvent.layout.width)} accessibilityLabel={`${user.points} points, ${tier.name} member. ${short ? `${short} more for ${reward.name.toLowerCase()}` : `${reward.name} is ready`}`} style={{ flex: 1, minWidth: 168, maxWidth: 240 }}>
      {w ? (
        <MemberCard compact width={w} tilt={false} name={user.name} points={user.points} tier={tier.name} tierId={tier.id} progress={p} foot={short ? `${short} more for ${reward.name.toLowerCase()}` : `${reward.name} is ready`} extra={<Press onPress={goCard} accessibilityLabel="Show member QR" hitSlop={8} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#ffffff59', alignItems: 'center', justifyContent: 'center' }}><QrCode size={18} color="#1b1a17" /></Press>} />
      ) : <View style={{ height: 176 }} />}
    </Press>
  )
}

export const goCard = () => router.push('/user/card')
