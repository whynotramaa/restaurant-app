import { View } from 'react-native'
import { Check } from '@/components/icons'
import { IconTile, REQUEST } from '@/components/admin'
import { ackRequest, since, useStore } from '@resto/core'
import { Button, Card, Empty, ListCard, Row, toast } from '@/components'

export function Requests() {
  const s = useStore()
  const list = s.tables.filter((t) => t.request)
  if (!list.length) return <Card><Empty art="bell" title="No requests right now." body="When a guest taps for water, a waiter or the bill, it shows up here and on the waiters' phones." /></Card>
  return (
    <ListCard>
      {list.map((t, i) => {
        const r = t.request!
        const q = REQUEST[r.kind]
        return (
          <Row
            key={t.id}
            last={i === list.length - 1}
            left={<IconTile icon={q.icon} tone={q.tone} size={40} />}
            title={`Table ${t.label} asks for ${q.ask}`}
            sub={`${since(r.at)} · ${t.server}${r.acked ? ' is on it' : ''}`}
            right={
              <View style={{ gap: 8, alignItems: 'flex-end' }}>
                {!r.acked ? <Button size="sm" label="Acknowledge" onPress={() => ackRequest(t.id)} accessibilityLabel={`Acknowledge request at Table ${t.label}`} /> : null}
                <Button size="sm" variant="ghost" label="Close request" icon={(p) => <Check {...p} />} onPress={() => { ackRequest(t.id, true); toast(`Request at Table ${t.label} closed.`) }} accessibilityLabel={`Close request at Table ${t.label}`} />
              </View>
            }
          />
        )
      })}
    </ListCard>
  )
}
