import { useState } from 'react'
import { View } from 'react-native'
import { challengeProgress, fmtDate, redeemReward, streakOf, tierOf, WEEKDAYS, type Reward } from '@resto/core'
import { radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Button, ConfirmSheet, Food, ListCard, Row, Section, T, toast } from '@/components'
import { useUser } from '@/lib/session'
import { PointsCard, UserScreen } from '@/views/user/head'
import { Ticket } from '@/views/user/ticket'

import { Carousel, Ring } from '@/views/user/kit'

const POPS = ['pop-butter', 'pop-mint', 'pop-sky', 'accent', 'pop-rose'] as const

export default function Rewards() {
  const { s, user } = useUser()
  const { c } = useTheme()
  const [pick, setPick] = useState<Reward>()
  const rewards = [...s.loyalty.rewards].sort((a, b) => a.points - b.points)
  const first = Math.max(0, rewards.findIndex((r) => r.points > (user?.points ?? 0)) - 1)
  const [at, setAt] = useState(first)
  if (!user) return null
  const { tier, life } = tierOf(s, user)
  const tiers = [...s.loyalty.tiers].sort((a, b) => a.from - b.from)
  const top = tiers[tiers.length - 1]!.from || 1
  const challenges = challengeProgress(s, user)
  const streak = streakOf(user)
  const { weeks: every, bonus } = s.loyalty.streak
  const lit = streak && streak % every === 0 ? every : streak % every
  return (
    <UserScreen back title="Rewards">
      <View style={{ flexDirection: 'row' }}>
        <PointsCard s={s} user={user} />
      </View>

      <Section title="Spend your points">
        <Carousel
          label="Rewards"
          items={rewards}
          index={Math.min(at, rewards.length - 1)}
          onIndex={setAt}
          card={0.6}
          render={(r, i, on) => {
            const can = user.points >= r.points
            return (
              <Ticket tone={POPS[i % POPS.length]} style={{ width: '100%', transform: [{ scale: on ? 1 : 0.94 }] }} stub={<Button size="sm" block variant={can ? 'primary' : 'secondary'} disabled={!can} label={can ? 'Use points' : `${r.points - user.points} more`} onPress={() => setPick(r)} />}>
                <View style={{ alignItems: 'center', gap: 8 }}>
                  <T v="label" c="ink-muted" tabular>{r.points} points</T>
                  <Food art={r.art} size={112} />
                  <T v="cardTitle" align="center" numberOfLines={2}>{r.name}</T>
                </View>
              </Ticket>
            )
          }}
        />
      </Section>

      <Section title="Your tier">
        <View style={{ gap: 12 }} accessible accessibilityLabel={`${tier.name} tier, ${life} lifetime points`}>
          <View style={{ height: 8, borderRadius: radius.pill, backgroundColor: c['surface-3'] }}>
            <View style={{ width: `${Math.min(100, (life / top) * 100)}%`, height: '100%', borderRadius: radius.pill, backgroundColor: c.accent }} />
            {tiers.map((t) => (
              <View key={t.id} style={{ position: 'absolute', left: `${(t.from / top) * 100}%`, top: -4, marginLeft: -8, width: 16, height: 16, borderRadius: 8, backgroundColor: life >= t.from ? c.accent : c['surface-3'], borderWidth: 3, borderColor: c.canvas }} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {tiers.map((t) => (
              <View key={t.id} style={{ alignItems: t.from === 0 ? 'flex-start' : t.from === top ? 'flex-end' : 'center' }}>
                <T v="bodySM" c={t.id === tier.id ? 'ink' : 'ink-muted'}>{t.name}</T>
                <T v="caption" c="ink-muted" tabular>{t.rate}× · {t.from}</T>
              </View>
            ))}
          </View>
        </View>
      </Section>

      {every > 0 && (
        <Section title="Weekly streak">
          <View accessible accessibilityLabel={`${streak}-week streak. Every ${every} weeks in a row earns ${bonus} points.`} style={{ gap: 12, padding: 16, borderRadius: radius.lg, backgroundColor: c.surface }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <T v="cardTitle">{streak ? `${streak} ${streak === 1 ? 'week' : 'weeks'} in a row` : 'Start a streak'}</T>
              <T v="caption" c="accent-ink" tabular>+{bonus}</T>
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {Array.from({ length: every }, (_, i) => <View key={i} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: i < lit ? c.accent : c['surface-2'] }} />)}
            </View>
            <T v="caption" c="ink-muted">Visit once a week. Every {every} weeks in a row earns {bonus} points.</T>
          </View>
        </Section>
      )}

      {challenges.length > 0 && (
        <Section title="This month">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {challenges.map((ch) => (
              <View key={ch.id} accessible accessibilityLabel={`${ch.title}, ${ch.have} of ${ch.target}, ${ch.bonus} bonus points`} style={{ width: '30%', flexGrow: 1 }}>
                <Ticket tone={ch.done ? 'pop-mint' : 'pop-butter'} style={{ flex: 1 }} stub={<T v="bodySM" align="center" c={ch.done ? 'success' : 'ink'} tabular>{ch.done ? 'Done' : `+${ch.bonus}`}</T>}>
                  <View style={{ alignItems: 'center', gap: 8, marginHorizontal: -8 }}>
                    <Ring value={ch.have / ch.target} size={64} stroke={7}>
                      <T v="bodySM" tabular>{ch.have}/{ch.target}</T>
                    </Ring>
                    <T v="caption" align="center" numberOfLines={2}>{ch.title}</T>
                  </View>
                </Ticket>
              </View>
            ))}
          </View>
        </Section>
      )}

      {s.loyalty.doubleDays.length ? <T v="caption" c="ink-muted" align="center">Double points every {s.loyalty.doubleDays.map((d) => WEEKDAYS[d]).join(' and ')}. Points earn on the bill total after discounts.</T> : null}

      <Section title="Points history">
        <ListCard>
          {user.ledger.map((e, i) => (
            <Row key={e.id} last={i === user.ledger.length - 1} title={e.reason} sub={fmtDate(e.at)} right={<T v="numeric" c={e.points > 0 ? 'success' : 'ink-muted'}>{e.points > 0 ? `+${e.points}` : e.points}</T>} />
          ))}
        </ListCard>
      </Section>

      <ConfirmSheet
        open={!!pick}
        onClose={() => setPick(undefined)}
        title={`Redeem ${pick?.name.toLowerCase()}?`}
        body={`${pick?.points} points come off your card and a code goes to your offers. Use it within 30 days.`}
        confirm="Redeem"
        keepLabel="Not now"
        note="Show the code when you pay."
        onConfirm={() => {
          const r = redeemReward(pick!.id)
          setPick(undefined)
          toast(r.msg, { tone: r.ok ? 'success' : 'danger' })
        }}
      />
    </UserScreen>
  )
}
