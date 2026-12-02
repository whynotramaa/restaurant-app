import { useRef, useState } from 'react'
import { Linking, View } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { Camera, Search, UserPlus, X } from '@/components/icons'
import { applyOffer, findMember, linkMember, liveOffers, money, tierOf, useStore, type Offer, type Tab } from '@resto/core'
import { radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Avatar, Button, Card, IconButton, Input, Sheet, T, toast } from '@/components'

export function MemberCard({ t }: { t: Tab }) {
  const s = useStore()
  const { c } = useTheme()
  const [open, setOpen] = useState(false)
  const u = s.users.find((x) => x.id === t.userId)
  const done = t.status === 'paid' || t.kind !== 'bill'
  if (!u) {
    if (done) return null
    return (
      <>
        <Card title="Member" sub="Scan the member QR or look them up by email, so points post when this bill is paid.">
          <Button label="Add a member" icon={(p) => <UserPlus {...p} />} onPress={() => setOpen(true)} style={{ marginTop: 12 }} />
        </Card>
        <FindSheet open={open} onClose={() => setOpen(false)} tabId={t.id} />
      </>
    )
  }
  const offers = liveOffers(u)
  const value = (o: Offer) => (o.kind === 'percent' ? `${o.value / 100}% off` : o.kind === 'flat' ? `${money(s, o.value)} off` : `Free ${s.menu.find((m) => m.id === o.itemId)?.name.toLowerCase() ?? 'item'}`)
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar name={u.name || u.email} size={44} />
        <View style={{ flex: 1 }}>
          <T v="cardTitle">{u.name || u.email}</T>
          <T v="caption" c="ink-muted">{tierOf(s, u).tier.name} · {u.points} points{u.allergies.length ? ' · has allergies' : ''}</T>
        </View>
        {!done ? <IconButton label="Remove member" size={44} icon={(p) => <X {...p} />} tone={c['ink-muted']} onPress={() => linkMember(t.id, undefined)} /> : null}
      </View>
      {!done && offers.length ? (
        <View style={{ gap: 8, marginTop: 16 }}>
          <T v="label" c="ink-muted">Offers they can use</T>
          {offers.map((o) => (
            <View key={o.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.sm, backgroundColor: c['surface-2'] }}>
              <View style={{ flex: 1 }}>
                <T v="bodySM">{o.title}</T>
                <T v="caption" c="ink-muted">{value(o)} · {o.code}</T>
              </View>
              <Button
                size="sm"
                variant="primary"
                label="Apply"
                disabled={!!t.discount}
                onPress={() => {
                  const r = applyOffer(t.id, u.id, o.id)
                  toast(r.msg, { tone: r.ok ? 'success' : 'danger' })
                }}
              />
            </View>
          ))}
          {t.discount ? <T v="caption" c="ink-muted">Remove the current discount to apply an offer.</T> : null}
        </View>
      ) : null}
    </Card>
  )
}

function FindSheet({ open, onClose, tabId }: { open: boolean; onClose: () => void; tabId: string }) {
  const s = useStore()
  const { c } = useTheme()
  const [q, setQ] = useState('')
  const [scan, setScan] = useState(false)
  const [perm, ask] = useCameraPermissions()
  const hit = findMember(s, q)
  const linked = useRef(false)
  const link = (id: string) => {
    if (linked.current) return
    linked.current = true
    linkMember(tabId, id)
    toast('Member added. Points post when the bill is paid.')
    setQ('')
    setScan(false)
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} title="Add a member" sub="Email, username or referral code, or scan their QR.">
      <Input value={q} onChangeText={setQ} placeholder="aarati@example.com" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" accessibilityLabel="Member email, username or code" />
      {q.trim() ? (
        hit ? (
          <Button block variant="primary" label={`Add ${hit.name || hit.email}`} icon={(p) => <Search {...p} />} onPress={() => link(hit.id)} />
        ) : (
          <T v="bodyS" c="ink-muted">No member matches yet. Check the spelling, or ask them to show their QR.</T>
        )
      ) : null}
      {scan ? (
        <View style={{ height: 280, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: c['surface-2'], alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          {perm?.granted ? (
            <CameraView
              style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => {
                const u = findMember(s, data)
                if (u) link(u.id)
              }}
            />
          ) : (
            <>
              <T v="bodyS" c="ink-muted" align="center" style={{ maxWidth: 240 }}>The camera reads the member QR in their Puzzles app.</T>
              <Button variant="primary" label={perm && !perm.canAskAgain ? 'Open settings' : 'Allow camera'} onPress={() => (perm && !perm.canAskAgain ? Linking.openSettings() : ask())} />
            </>
          )}
        </View>
      ) : (
        <Button block label="Scan member QR" icon={(p) => <Camera {...p} />} onPress={() => { linked.current = false; setScan(true) }} />
      )}
    </Sheet>
  )
}
