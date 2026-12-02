import { useState } from 'react'
import { View } from 'react-native'
import { Ban, Check, Percent, Undo2, X, type LucideIcon } from '@/components/icons'
import { useStore, isOwner, me, decideApproval, since, fmtDateTime, type Approval } from '@resto/core'
import { Button, Card, ConfirmSheet, Empty, ListCard, Row, Screen, Segmented, Status, T, toast } from '@/components'
import { useTheme } from '@/theme'
import { useMoney } from '@/lib/money'

const KIND: Record<Approval['kind'], { Icon: LucideIcon; word: string; tone: string }> = {
  discount: { Icon: Percent, word: 'Discount', tone: 'accent-soft' },
  void: { Icon: Ban, word: 'Remove item', tone: 'danger-soft' },
  refund: { Icon: Undo2, word: 'Refund', tone: 'pop-sky' },
}
const ST: Record<Approval['status'], [string, string]> = { pending: ['Waiting', 'pop-butter'], approved: ['Approved', 'success'], rejected: ['Rejected', 'danger'] }

export default function Approvals() {
  const s = useStore()
  const { c } = useTheme()
  const { m } = useMoney()
  const owner = isOwner(s)
  const person = me(s)!
  const [view, setView] = useState<'pending' | 'history'>('pending')
  const [reject, setReject] = useState<Approval | null>(null)
  const mine = owner ? s.approvals : s.approvals.filter((a) => a.by === person.name)
  const pending = mine.filter((a) => a.status === 'pending')
  const history = mine.filter((a) => a.status !== 'pending')

  return (
    <Screen
      back="More"
      title="Approvals"
      sub={owner ? `Admins ask here when a discount is over the ${s.settings.discountLimitBps / 100}% limit, an item is removed after cooking starts, or a paid bill needs a refund.` : 'Requests you sent to the owner, and what they decided.'}
    >
      <Segmented label="Approvals" value={view} onChange={setView} block items={[{ value: 'pending', label: 'Waiting', count: pending.length }, { value: 'history', label: 'Decided', count: history.length }]} />

      {view === 'pending' ? (
        pending.length === 0 ? (
          <Card>
            <Empty icon={(p) => <Check {...p} />} title="Nothing waits for a decision." body={owner ? 'New requests arrive here and by email the moment an admin sends one.' : 'When you ask for something above your limit, it shows here until the owner decides.'} />
          </Card>
        ) : (
          <View style={{ gap: 12 }}>
            {pending.map((a) => {
              const k = KIND[a.kind]
              return (
                <Card key={a.id}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: (c as Record<string, unknown>)[k.tone] as string, alignItems: 'center', justifyContent: 'center' }}>
                      <k.Icon size={18} color={k.tone === 'pop-sky' ? c['on-pop'] : c.ink} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T v="cardTitle">{a.title}</T>
                      <T v="caption" c="ink-muted">{`${a.by} · ${since(a.at)}`}</T>
                    </View>
                    {a.amount > 0 && <T v="numeric" tabular>{m(a.amount)}</T>}
                  </View>
                  <View style={{ gap: 4 }}>
                    <T v="label" c="ink-muted">Reason</T>
                    <T v="bodyS">{`“${a.reason}”`}</T>
                  </View>
                  <View style={{ gap: 4 }}>
                    <T v="label" c="ink-muted">Details</T>
                    <T v="bodyS">{a.detail}</T>
                  </View>
                  {owner ? (
                    <View style={{ gap: 8 }}>
                      <Button
                        block
                        variant="primary"
                        label="Approve"
                        icon={(p) => <Check {...p} />}
                        onPress={() => {
                          decideApproval(a.id, true)
                          toast(`${k.word} approved. ${a.by.split(' ')[0]} can see it.`)
                        }}
                      />
                      <Button block variant="ghost" label="Reject" icon={(p) => <X {...p} />} onPress={() => setReject(a)} />
                    </View>
                  ) : (
                    <Status token="pop-butter" live>Waiting for the owner</Status>
                  )}
                </Card>
              )
            })}
          </View>
        )
      ) : history.length === 0 ? (
        <Card>
          <Empty title="No decisions yet." />
        </Card>
      ) : (
        <ListCard>
          {history.map((a, i) => (
            <Row
              key={a.id}
              last={i === history.length - 1}
              title={a.title}
              sub={`${KIND[a.kind].word} · ${a.by} · “${a.reason}”${a.decidedAt ? ` · ${fmtDateTime(a.decidedAt)}` : ''}`}
              right={<Status token={ST[a.status][1]}>{ST[a.status][0]}</Status>}
            />
          ))}
        </ListCard>
      )}

      <ConfirmSheet
        open={!!reject}
        onClose={() => setReject(null)}
        title={`Reject “${reject?.title}”?`}
        body={`${reject?.by.split(' ')[0]} sees your note. Nothing on the bill changes.`}
        confirm="Reject request"
        danger
        reasonLabel="Note for the admin"
        onConfirm={(note) => {
          if (!reject) return
          decideApproval(reject.id, false, note)
          toast('Request rejected.')
        }}
      />
    </Screen>
  )
}
