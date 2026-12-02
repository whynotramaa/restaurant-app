import { View } from 'react-native'
import { Check } from '@/components/icons'
import { IconTile, REQUEST } from '@/components/admin'
import { ackRequest, since as ago, useStore, type GuestRequestKind } from '@resto/core'
import { Button, Card, Empty, T } from '@/components'
import { toast } from '@/components/overlay'
import { useTick } from '@/lib/hooks'
import { WaiterScreen } from './head'


export function Requests() {
  const s = useStore()
  useTick()
  const rows = s.tables.flatMap((t) => (t.request ? [{ t, r: t.request }] : [])).sort((a, b) => a.r.at.localeCompare(b.r.at))
  return (
    <WaiterScreen title="Requests">
      {rows.length === 0 ? (
        <Empty art="bell" title="No one is waiting on you." body="When a guest asks for water, a waiter or the bill, it shows up here, oldest first." />
      ) : (
        <View style={{ gap: 12 }}>
          {rows.map(({ t, r }) => {
            const { icon, tone, ask } = REQUEST[r.kind as GuestRequestKind]
            return (
              <Card key={t.id}>
                <View style={{ gap: 16 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                    <IconTile icon={icon} tone={tone} size={52} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <T v="cardTitle">Table {t.label} asks for {ask}</T>
                      <T v="bodyS" c="ink-muted" tabular>{ago(r.at)}{r.acked ? ' · on it' : ''}</T>
                    </View>
                  </View>
                  {r.acked ? (
                    <Button size="lg" variant="secondary" block label="Close" icon={(p) => <Check {...p} />} accessibilityLabel={`Close request at Table ${t.label}`} onPress={() => { ackRequest(t.id, true); toast(`Request at Table ${t.label} closed.`) }} />
                  ) : (
                    <Button size="lg" variant="primary" block label="Acknowledge" accessibilityLabel={`Acknowledge request at Table ${t.label}`} onPress={() => { ackRequest(t.id); toast(`Request at Table ${t.label} acknowledged.`) }} />
                  )}
                </View>
              </Card>
            )
          })}
        </View>
      )}
    </WaiterScreen>
  )
}
