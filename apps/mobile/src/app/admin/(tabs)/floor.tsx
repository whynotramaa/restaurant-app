import { useState } from 'react'
import { View } from 'react-native'
import { useStore, mins, stateWord, stateToken, tableAllergy } from '@resto/core'
import { Screen, Segmented, Status, T } from '@/components'
import { AdminActions } from '@/components/admin'
import { useTick } from '@/lib/hooks'
import { ManageTables } from '@/views/admin/floor/manage'
import { REQ_LABEL, TableSheet } from '@/views/admin/floor/detail'
import { IsoFloor } from '@/views/admin/floor/iso'

const LIVE = ['seated', 'ordered', 'served', 'bill_requested']

export default function Floor() {
  useTick()
  const s = useStore()
  const [area, setArea] = useState(s.areas[0]?.id ?? '')
  const [sel, setSel] = useState<string | null>(null)
  const cur = s.areas.find((a) => a.id === area) ?? s.areas[0]
  const tables = s.tables.filter((t) => t.areaId === cur?.id)
  const seated = tables.reduce((x, t) => x + (LIVE.includes(t.state) ? t.guests ?? 0 : 0), 0)
  const seats = tables.reduce((x, t) => x + t.seats, 0)
  const moveArea = (d: number) => {
    const n = s.areas[s.areas.findIndex((x) => x.id === cur?.id) + d]
    if (n) {
      setArea(n.id)
      setSel(null)
    }
  }

  return (
    <Screen title="Floor" actions={<AdminActions />} swipe={{ prev: () => moveArea(-1), next: () => moveArea(1) }}>
      <Segmented label="Area" block value={cur?.id ?? ''} onChange={(v) => { setArea(v); setSel(null) }} items={s.areas.map((a) => ({ value: a.id, label: a.name, count: s.tables.filter((t) => t.areaId === a.id && t.state === 'free').length }))} />

      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityLabel="Legend">
          {(['free', 'seated', 'ordered', 'bill_requested', 'cleaning', 'reserved'] as const).map((k) => (
            <Status key={k} token={stateToken[k]}>{`${stateWord[k]} ${tables.filter((t) => (k === 'ordered' ? ['ordered', 'served'] : [k]).includes(t.state)).length}`}</Status>
          ))}
        </View>
        <T v="caption" c="ink-muted" tabular>{`${seated} of ${seats} seats taken · ${tables.length} tables`}</T>
      </View>

      <IsoFloor
        tables={tables}
        selected={sel}
        onPick={setSel}
        badge={(t) => (t.request && !t.request.acked ? REQ_LABEL[t.request.kind] : undefined)}
        label={(t) => [t.guests ? `${t.guests} guests` : `${t.seats} seats`, LIVE.includes(t.state) && t.seatedAt ? mins(t.seatedAt) : '', tableAllergy(s, t.id) ?? ''].filter(Boolean).join(', ')}
      />

      <ManageTables />

      <TableSheet
        id={sel}
        onClose={() => setSel(null)}
        onMoved={(to) => {
          setSel(to)
          const a = s.tables.find((x) => x.id === to)?.areaId
          if (a) setArea(a)
        }}
      />
    </Screen>
  )
}
