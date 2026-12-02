import { useState } from 'react'
import { View } from 'react-native'
import { Ban, Crown, Mail, RotateCcw, UserPlus } from '@/components/icons'
import { invitePerson, resendInvite, roleLabel, setPersonStatus, setRoles, since, transferOwnership, type Person, type Role } from '@resto/core'
import { Avatar, Button, Card, Chip, ConfirmSheet, Field, Input, ListCard, Row, Screen, Sheet, Status, T, toast } from '@/components'
import { OwnerOnly } from '@/components/admin'
import { useMe } from '@/lib/session'

type Pick = Exclude<Role, 'master_admin'>

const ROLES: { id: Pick; label: string; body: string }[] = [
  { id: 'admin', label: 'Admin', body: 'Runs service on the web dashboard, desktop and phone: floor, orders, bills, cash, menu, stock and accounts.' },
  { id: 'kitchen_admin', label: 'Kitchen', body: 'Runs the kitchen screen: starts and finishes tickets, marks dishes sold out, logs what is thrown away. Sees no prices.' },
  { id: 'waiter', label: 'Waiter', body: 'Carries ready food, ticks it delivered and answers guest requests. Never takes orders or sees prices.' },
]
const ST: Record<Person['status'], [string, string]> = { active: ['Active', 'success'], invited: ['Invited', 'pop-butter'], revoked: ['Revoked', 'danger'], expired: ['Expired', 'ink-muted'] }

function RoleChips({ value, onChange }: { value: Role[]; onChange: (r: Role[]) => void }) {
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {ROLES.map((r) => (
          <Chip key={r.id} label={r.label} selected={value.includes(r.id)} onPress={() => onChange(value.includes(r.id) ? value.filter((x) => x !== r.id) : [...value, r.id])} />
        ))}
      </View>
      {ROLES.filter((r) => value.includes(r.id)).map((r) => (
        <T key={r.id} v="bodyS" c="ink-muted">{`${roleLabel(r.id)}. ${r.body}`}</T>
      ))}
    </View>
  )
}

export default function People() {
  const { s, person: self, owner } = useMe()
  const [inviting, setInviting] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [invRoles, setInvRoles] = useState<Role[]>(['admin'])
  const [open, setOpen] = useState<Person | null>(null)
  const [roles, setR] = useState<Role[]>([])
  const [revoking, setRevoking] = useState<Person | null>(null)
  const [handing, setHanding] = useState<Person | null>(null)
  if (!owner || !self) return <OwnerOnly title="People" />
  const counts = (r: Role) => s.people.filter((p) => p.status === 'active' && p.roles.includes(r)).length
  const taken = s.people.some((p) => p.email.toLowerCase() === email.trim().toLowerCase())
  const live = open ? (s.people.find((p) => p.id === open.id) ?? open) : null
  const isSelf = live?.id === self.id

  const startInvite = () => {
    setName('')
    setEmail('')
    setInvRoles(['admin'])
    setInviting(true)
  }
  const show = (p: Person) => {
    setR(p.roles.filter((r) => r !== 'master_admin'))
    setOpen(p)
  }

  return (
    <Screen
      back="More"
      title="People"
      sub="Everyone who can sign in to Puzzles. Only you can invite people, change roles and revoke access."
      footer={<Button variant="primary" label="Invite person" icon={(p) => <UserPlus {...p} />} onPress={startInvite} block />}
    >
      <ListCard>
        {s.people.map((p, i) => (
          <Row
            key={p.id}
            last={i === s.people.length - 1}
            onPress={() => show(p)}
            accessibilityLabel={`Open ${p.name}`}
            left={<Avatar name={p.name} />}
            title={p.id === self.id ? `${p.name} · you` : p.name}
            sub={`${p.roles.map(roleLabel).join(', ')} · ${p.status === 'invited' ? `Invited ${since(p.invitedAt)}` : p.lastActive ? since(p.lastActive) : 'Not active yet'}`}
            right={<Status token={ST[p.status][1]}>{ST[p.status][0]}</Status>}
          />
        ))}
      </ListCard>

      <Card title="What each role can do">
        <View style={{ gap: 12 }}>
          <View style={{ gap: 2 }}>
            <T v="bodySM">Owner · 1</T>
            <T v="bodyS" c="ink-muted">Everything, plus people, roles, settings, approvals over the limits, the full audit log and data export.</T>
          </View>
          {ROLES.map((r) => (
            <View key={r.id} style={{ gap: 2 }}>
              <T v="bodySM">{`${r.label} · ${counts(r.id)}`}</T>
              <T v="bodyS" c="ink-muted">{r.body}</T>
            </View>
          ))}
        </View>
      </Card>

      <Sheet
        open={inviting}
        onClose={() => setInviting(false)}
        title="Invite a person"
        sub="They get an email with a link. They sign in with a code sent to the same address. Invites expire after 7 days."
        footer={
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Button variant="ghost" label="Cancel" onPress={() => setInviting(false)} block />
            </View>
            <View style={{ flex: 2 }}>
              <Button
                variant="primary"
                label="Send invite"
                disabled={!invRoles.length || taken || !name.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())}
                block
                onPress={() => {
                  invitePerson(name.trim(), email.trim(), invRoles)
                  toast(`Invite sent to ${email.trim()}.`)
                  setInviting(false)
                }}
              />
            </View>
          </View>
        }
      >
        <View style={{ gap: 16 }}>
          <Field label="Name">
            <Input value={name} onChangeText={setName} autoCapitalize="words" accessibilityLabel="Name" />
          </Field>
          <Field label="Email" error={taken ? 'This email already has access or an invite.' : undefined}>
            <Input value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} invalid={taken} accessibilityLabel="Email" />
          </Field>
          <Field label="Roles">
            <RoleChips value={invRoles} onChange={setInvRoles} />
          </Field>
        </View>
      </Sheet>

      <Sheet open={!!live} onClose={() => setOpen(null)} title={live?.name} sub={live ? `${live.email} · ${ST[live.status][0]}` : undefined}>
        {live ? (
          <View style={{ gap: 16 }}>
            {!isSelf && live.status !== 'revoked' ? (
              <View style={{ gap: 12 }}>
                <Field label={`Roles for ${live.name}`} help="A person with several roles sees a role switcher in the staff app.">
                  <RoleChips value={roles} onChange={setR} />
                </Field>
                <Button
                  variant="primary"
                  label="Save roles"
                  disabled={!roles.length}
                  block
                  onPress={() => {
                    setRoles(live.id, roles)
                    toast(`Roles for ${live.name} updated.`)
                    setOpen(null)
                  }}
                />
              </View>
            ) : null}
            {live.status === 'invited' ? (
              <Button label="Resend invite" icon={(p) => <Mail {...p} />} block onPress={() => { resendInvite(live.id); toast(`Invite sent again to ${live.email}.`); setOpen(null) }} />
            ) : null}
            {!isSelf && live.status === 'active' && live.roles.includes('admin') ? (
              <Button label="Hand over ownership" icon={(p) => <Crown {...p} />} block onPress={() => { setOpen(null); setHanding(live) }} />
            ) : null}
            {!isSelf && live.status !== 'revoked' ? (
              <Button variant="danger" label="Revoke access" icon={(p) => <Ban {...p} />} block onPress={() => { setOpen(null); setRevoking(live) }} />
            ) : null}
            {live.status === 'revoked' ? (
              <Button label="Restore" icon={(p) => <RotateCcw {...p} />} block onPress={() => { setPersonStatus(live.id, 'active'); toast(`${live.name} can sign in again.`); setOpen(null) }} />
            ) : null}
            {isSelf ? <T v="bodyS" c="ink-muted">This is you. You cannot change your own roles or access.</T> : null}
          </View>
        ) : null}
      </Sheet>

      <ConfirmSheet
        open={!!revoking}
        onClose={() => setRevoking(null)}
        title={`Revoke access for ${revoking?.name}?`}
        body="They are signed out of every device at once and cannot sign in again until you restore them."
        confirm="Revoke access"
        danger
        reasonLabel="Reason"
        onConfirm={(reason) => {
          if (!revoking) return
          setPersonStatus(revoking.id, 'revoked', reason)
          toast(`${revoking.name} was signed out everywhere.`)
        }}
      />
      <ConfirmSheet
        open={!!handing}
        onClose={() => setHanding(null)}
        title={`Hand ownership to ${handing?.name}?`}
        body="They become the owner of Puzzles with every right you have now. You stay on as an admin and lose owner rights straight away."
        confirm="Hand over ownership"
        danger
        onConfirm={() => {
          if (!handing) return
          transferOwnership(handing.id)
          toast(`${handing.name} is now the owner.`)
        }}
      />
    </Screen>
  )
}
