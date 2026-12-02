import { View } from 'react-native'
import { router, type Href } from 'expo-router'
import { Bell } from '@/components/icons'
import { useStore, markNotice, markAllNotices, since } from '@resto/core'
import { Button, Card, Empty, Press, Screen, T } from '@/components'
import { radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { alpha } from '@/lib/hooks'

const ROUTES: Record<string, string> = { '/approvals': '/admin/approvals', '/cash': '/admin/cash', '/stock': '/admin/stock', '/payables': '/admin/payables', '/guests': '/admin/guests' }
const target = (href: string) => (ROUTES[href] ?? `/admin${href}`) as Href

export default function Notices() {
  const s = useStore()
  const { c } = useTheme()
  const unread = s.notices.filter((n) => !n.read).length
  return (
    <Screen back title="Notifications" actions={<Button label="Mark all read" variant="ghost" size="sm" disabled={!unread} onPress={markAllNotices} />}>
      {s.notices.length === 0 ? (
        <Card>
          <Empty icon={(p) => <Bell {...p} />} title="Nothing new." body="Alerts for approvals, cash, stock and bills to pay land here." />
        </Card>
      ) : (
        <View style={{ backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, borderColor: c.line, overflow: 'hidden' }}>
          {s.notices.map((n, i) => (
            <Press
              key={n.id}
              scale={0.99}
              accessibilityLabel={`${n.read ? '' : 'Unread. '}${n.title}. ${n.body}`}
              onPress={() => {
                markNotice(n.id)
                router.push(target(n.href))
              }}
              style={{ padding: 16, gap: 4, backgroundColor: n.read ? 'transparent' : alpha(c['accent-soft'], 0.5), borderBottomWidth: i === s.notices.length - 1 ? 0 : 1, borderBottomColor: c.line }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {!n.read ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.accent }} /> : null}
                <T v={n.read ? 'bodyS' : 'bodySM'} style={{ flex: 1 }}>{n.title}</T>
              </View>
              <T v="caption" c="ink-muted">{n.body}</T>
              <T v="caption" c="ink-faint">{since(n.at)}</T>
            </Press>
          ))}
        </View>
      )}
    </Screen>
  )
}
