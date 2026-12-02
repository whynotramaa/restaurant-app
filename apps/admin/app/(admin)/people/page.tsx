'use client'

import { useEffect, useState } from 'react'
import { UserPlus, Pencil, Ban, RotateCcw, Mail, Crown } from 'lucide-react'
import { useStore, isOwner, me, invitePerson, setRoles, setPersonStatus, resendInvite, transferOwnership, roleLabel } from '@resto/core'
import { since } from '@resto/core'
import { PageHead, Card, Button, Status, Dialog, Field, Avatar, ConfirmDialog, toast, tone } from '@/components/ui'
import { OwnerOnly } from '@/components/bits'
import type { Person, Role } from '@resto/core'

const ROLES: { id: Exclude<Role, 'master_admin'>; label: string; body: string }[] = [
  { id: 'admin', label: 'Admin', body: 'Runs service on the web dashboard, desktop and phone: floor, orders, bills, cash, menu, stock and accounts.' },
  { id: 'kitchen_admin', label: 'Kitchen', body: 'Runs the kitchen screen: starts and bumps tickets, fires courses, marks dishes unavailable, logs waste. Sees no prices.' },
  { id: 'waiter', label: 'Waiter', body: 'Carries ready food, ticks it delivered and answers guest requests. Never takes orders or sees prices.' },
]
const ST: Record<Person['status'], [string, string]> = { active: ['Active', tone.success], invited: ['Invited', tone.butter], revoked: ['Revoked', tone.danger], expired: ['Expired', tone.muted] }

export default function People() {
  const s = useStore()
  const [inviting, setInviting] = useState(false)
  const [editing, setEditing] = useState<Person | null>(null)
  const [revoking, setRevoking] = useState<Person | null>(null)
  const [handing, setHanding] = useState<Person | null>(null)
  if (!isOwner(s)) return <OwnerOnly title="People" />
  const self = me(s)!
  const counts = (r: Role) => s.people.filter((p) => p.status === 'active' && p.roles.includes(r)).length

  return (
    <div className="a-page">
      <PageHead
        title="People"
        sub="Everyone who can sign in to Puzzles. Only you can invite people, change roles and revoke access."
        actions={
          <Button variant="primary" icon={<UserPlus />} onClick={() => setInviting(true)}>
            Invite person
          </Button>
        }
      />
      <div className="a-grid" style={{ alignItems: 'start' }}>
        <div className="a-span-8">
          <div className="a-card is-flush">
            <div className="a-table-wrap">
              <table className="a-table">
                <thead>
                  <tr>
                    <th>Person</th>
                    <th>Roles</th>
                    <th>Status</th>
                    <th>Last active</th>
                    <th className="is-actions"><span className="a-sr">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {s.people.map((p) => {
                    const isSelf = p.id === self.id
                    return (
                      <tr key={p.id} className={p.status === 'revoked' ? 'is-muted' : ''}>
                        <td>
                          <div className="a-row">
                            <Avatar name={p.name} />
                            <div className="a-cell-main">
                              <strong>
                                {p.name}
                                {isSelf && <span className="a-muted" style={{ fontWeight: 400 }}> · you</span>}
                              </strong>
                              <span>{p.email}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="a-row-s a-wrap">
                            {p.roles.map((r) => (
                              <span key={r} className="m-pill" style={r === 'master_admin' ? { background: 'var(--accent-soft)', color: 'var(--accent-ink)' } : undefined}>
                                {roleLabel(r)}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td>
                          <Status c={ST[p.status][1]}>{ST[p.status][0]}</Status>
                        </td>
                        <td className="a-muted">{p.status === 'invited' ? `Invited ${since(p.invitedAt)}` : p.lastActive ? since(p.lastActive) : '—'}</td>
                        <td className="is-actions">
                          {!isSelf && p.status !== 'revoked' && <Button size="xs" variant="ghost" icon={<Pencil />} aria-label={`Change roles for ${p.name}`} onClick={() => setEditing(p)} />}
                          {p.status === 'invited' && <Button size="xs" variant="ghost" icon={<Mail />} aria-label={`Resend invite to ${p.name}`} onClick={() => { resendInvite(p.id); toast(`Invite sent again to ${p.email}.`) }} />}
                          {!isSelf && p.status === 'active' && p.roles.includes('admin') && <Button size="xs" variant="ghost" icon={<Crown />} aria-label={`Hand ownership to ${p.name}`} onClick={() => setHanding(p)} />}
                          {!isSelf && p.status !== 'revoked' && <Button size="xs" variant="ghost" icon={<Ban />} aria-label={`Revoke access for ${p.name}`} onClick={() => setRevoking(p)} />}
                          {p.status === 'revoked' && (
                            <Button size="xs" icon={<RotateCcw />} onClick={() => { setPersonStatus(p.id, 'active'); toast(`${p.name} can sign in again.`) }}>
                              Restore
                            </Button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div className="a-span-4">
          <Card title="What each role can do">
            <div className="a-list">
              <div className="a-list-row" style={{ alignItems: 'flex-start' }}>
                <div className="a-cell-main a-grow">
                  <strong>Owner · 1</strong>
                  <span>Everything, plus people, roles, settings, approvals over the limits, the full audit log and data export.</span>
                </div>
              </div>
              {ROLES.map((r) => (
                <div key={r.id} className="a-list-row" style={{ alignItems: 'flex-start' }}>
                  <div className="a-cell-main a-grow">
                    <strong>
                      {r.label} · {counts(r.id)}
                    </strong>
                    <span>{r.body}</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <InviteDialog open={inviting} onClose={() => setInviting(false)} />
      <RolesDialog p={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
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
      <ConfirmDialog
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
    </div>
  )
}

function RoleChecks({ value, onChange }: { value: Role[]; onChange: (r: Role[]) => void }) {
  return (
    <div className="a-stack-s">
      {ROLES.map((r) => (
        <label key={r.id} className="a-opt" style={{ height: 'auto', padding: '12px 14px', alignItems: 'flex-start' }}>
          <input type="checkbox" style={{ marginTop: 2 }} checked={value.includes(r.id)} onChange={(e) => onChange(e.target.checked ? [...value, r.id] : value.filter((x) => x !== r.id))} />
          <span className="a-cell-main">
            <strong style={{ fontSize: 14 }}>{r.label}</strong>
            <span>{r.body}</span>
          </span>
        </label>
      ))}
    </div>
  )
}

function InviteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [roles, setR] = useState<Role[]>(['admin'])
  useEffect(() => {
    if (open) {
      setName('')
      setEmail('')
      setR(['admin'])
    }
  }, [open])
  const taken = s.people.some((p) => p.email.toLowerCase() === email.trim().toLowerCase())
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Invite a person"
      sub="They get an email with a link. They sign in with a code sent to the same address. Invites expire after 7 days."
      onSubmit={() => {
        invitePerson(name.trim(), email.trim(), roles)
        toast(`Invite sent to ${email.trim()}.`)
        onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!roles.length || taken}>Send invite</Button>
        </>
      }
    >
      <div className="a-form">
        <Field label="Name" htmlFor="inv-name">
          <input id="inv-name" className="a-input" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
        </Field>
        <Field label="Email" htmlFor="inv-email" error={taken ? 'This email already has access or an invite.' : undefined}>
          <input id="inv-email" className="a-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={taken} required />
        </Field>
      </div>
      <div className="a-field">
        <span className="a-field-label">Roles</span>
        <RoleChecks value={roles} onChange={setR} />
      </div>
    </Dialog>
  )
}

function RolesDialog({ p, onClose }: { p: Person | null; onClose: () => void }) {
  const [roles, setR] = useState<Role[]>([])
  useEffect(() => setR(p?.roles.filter((r) => r !== 'master_admin') ?? []), [p])
  return (
    <Dialog
      open={!!p}
      onClose={onClose}
      title={`Roles for ${p?.name}`}
      sub="A person with several roles sees a role switcher in the staff app."
      onSubmit={() => {
        if (!p) return
        setRoles(p.id, roles)
        toast(`Roles for ${p.name} updated.`)
        onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!roles.length}>Save roles</Button>
        </>
      }
    >
      <RoleChecks value={roles} onChange={setR} />
    </Dialog>
  )
}
