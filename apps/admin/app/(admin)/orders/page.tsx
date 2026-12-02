'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Plus, Minus, Search, Flame, Check, ChevronRight, GlassWater, ConciergeBell, Receipt, Trash2 } from 'lucide-react'
import { computeBill } from '@resto/domain'
import { useStore, money, tabTotals, placeOrder, advanceLine, fireCourse, serveAllReady, ackRequest, channelLabel, type DraftLine } from '@resto/core'
import { mins, since } from '@resto/core'
import { PageHead, Button, Empty, Dialog, Field, Tabs, Art, Diet, toast, statusIcon } from '@/components/ui'
import { useTick, useQueryFlag } from '@/components/bits'
import type { Channel, LineState, MenuItem, Tab } from '@resto/core'

const LINE: Record<LineState, { word: string; c: string; next?: string }> = {
  held: { word: 'Held', c: 'var(--ink-faint)', next: 'Fire' },
  sent: { word: 'Sent', c: 'var(--pop-sky)', next: 'Start' },
  preparing: { word: 'Cooking', c: 'var(--accent)', next: 'Ready' },
  ready: { word: 'Ready', c: 'var(--pop-mint)', next: 'Served' },
  served: { word: 'Served', c: 'var(--success)' },
  voided: { word: 'Voided', c: 'var(--danger)' },
}

function stage(t: Tab) {
  const live = t.lines.filter((l) => l.state !== 'voided' && l.state !== 'held')
  if (live.some((l) => l.state === 'ready')) return 'ready'
  if (live.some((l) => l.state === 'preparing')) return 'cooking'
  if (live.some((l) => l.state === 'sent')) return 'new'
  return 'served'
}

const COLS = [
  { id: 'new', label: 'New', hint: 'Sent to the kitchen, not started' },
  { id: 'cooking', label: 'Cooking', hint: 'The kitchen has started' },
  { id: 'ready', label: 'Ready to serve', hint: 'Waiting at the pass' },
  { id: 'served', label: 'Served', hint: 'Everything delivered' },
] as const

export default function Orders() {
  useTick()
  const s = useStore()
  const [view, setView] = useState<'board' | 'requests'>('board')
  const [channel, setChannel] = useState<'all' | Channel>('all')
  const [compose, setCompose] = useState(false)
  const [newFlag] = useQueryFlag('new')
  const [tableFlag, setTableFlag] = useQueryFlag('table')
  useEffect(() => {
    if (newFlag || tableFlag) setCompose(true)
  }, [newFlag, tableFlag])

  const open = s.tabs.filter((t) => t.kind === 'bill' && t.status !== 'paid' && t.status !== 'voided' && t.lines.length > 0 && (channel === 'all' || t.channel === channel))
  const requests = s.tables.filter((t) => t.request)

  return (
    <div className="a-page">
      <PageHead
        title="Orders"
        sub="Every open order across tables, the counter, takeaway and phone. Guests order from their phones; you can add orders here."
        actions={
          <Button variant="primary" icon={<Plus />} onClick={() => setCompose(true)}>
            New order
          </Button>
        }
      />
      <div className="a-between a-wrap">
        <Tabs label="View" value={view} onChange={setView} items={[{ value: 'board', label: 'Order board', count: open.length }, { value: 'requests', label: 'Guest requests', count: requests.length }]} />
        {view === 'board' && <Tabs label="Channel" value={channel} onChange={setChannel} items={[{ value: 'all', label: 'All' }, ...(['dine_in', 'takeaway', 'counter', 'phone'] as const).map((c) => ({ value: c, label: channelLabel(c) }))]} />}
      </div>

      {view === 'board' ? (
        open.length === 0 ? (
          <div className="a-card">
            <Empty art="ticket" title="No open orders." body="Orders from guest phones and from this screen land here and move across as the kitchen works." action={<Button variant="primary" icon={<Plus />} onClick={() => setCompose(true)}>New order</Button>} />
          </div>
        ) : (
          <div className="a-kanban">
            {COLS.map((col) => {
              const list = open.filter((t) => stage(t) === col.id).sort((a, b) => a.openedAt.localeCompare(b.openedAt))
              return (
                <section key={col.id} className="a-col" aria-label={col.label}>
                  <div className="a-col-head" title={col.hint}>
                    <span className="a-eyebrow">{col.label}</span>
                    <span className="m-pill">{list.length}</span>
                  </div>
                  {list.map((t) => (
                    <Ticket key={t.id} t={t} />
                  ))}
                  {list.length === 0 && <p className="a-faint a-small" style={{ padding: '16px 4px' }}>{col.hint}.</p>}
                </section>
              )
            })}
          </div>
        )
      ) : requests.length === 0 ? (
        <div className="a-card">
          <Empty art="bell" title="No requests right now." body="When a guest taps for water, a waiter or the bill, it shows up here and on the waiters' phones." />
        </div>
      ) : (
        <div className="a-card is-flush">
          <div className="a-list">
            {requests.map((t) => (
              <div key={t.id} className="a-list-row">
                <span className="a-ico-disc t-sky">{t.request!.kind === 'water' ? <GlassWater /> : t.request!.kind === 'waiter' ? <ConciergeBell /> : <Receipt />}</span>
                <div className="a-cell-main a-grow">
                  <strong>
                    Table {t.label} asks for {t.request!.kind === 'water' ? 'water' : t.request!.kind === 'waiter' ? 'a waiter' : 'the bill'}
                  </strong>
                  <span>
                    {since(t.request!.at)} · {t.server}
                    {t.request!.acked ? ' is on it' : ''}
                  </span>
                </div>
                {!t.request!.acked && (
                  <Button size="xs" onClick={() => ackRequest(t.id)}>
                    On it
                  </Button>
                )}
                <Button size="xs" variant="ghost" icon={<Check />} onClick={() => { ackRequest(t.id, true); toast(`Request at Table ${t.label} closed.`) }}>
                  Done
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <Composer open={compose} onClose={() => { setCompose(false); setTableFlag(null) }} presetTable={tableFlag ?? undefined} />
    </div>
  )
}

function Ticket({ t }: { t: Tab }) {
  const s = useStore()
  const held = t.lines.some((l) => l.state === 'held')
  const ready = t.lines.some((l) => l.state === 'ready')
  const age = (Date.now() - new Date(t.openedAt).getTime()) / 60_000
  return (
    <article className="a-ticket" aria-label={`${t.tableLabel ? `Table ${t.tableLabel}` : t.name}, order ${t.no}`}>
      <div className="a-between" style={{ alignItems: 'flex-start' }}>
        <div className="a-cell-main">
          <strong style={{ fontSize: 16, lineHeight: '22px' }}>{t.tableLabel ? `Table ${t.tableLabel}` : t.name}</strong>
          <span>
            #{t.no} · {channelLabel(t.channel)}
          </span>
        </div>
        <span className={`a-num a-small ${age > 30 ? 'a-danger' : 'a-muted'}`}>{mins(t.openedAt)}</span>
      </div>
      <div className="a-ticket-lines">
        {t.lines
          .filter((l) => l.state !== 'voided')
          .map((l) => (
            <div key={l.id}>
              <span className="a-grow" style={{ minWidth: 0 }}>
                <span className="a-strong">{l.qty} ×</span> {l.name}
                {l.mods && <span className="a-faint"> · {l.mods}</span>}
                {l.course && l.course > 1 && <span className="a-faint"> · course {l.course}</span>}
              </span>
              {LINE[l.state].next && l.state !== 'held' ? (
                <button type="button" className="a-line-state" style={{ ['--c' as string]: LINE[l.state].c, border: 0, cursor: 'pointer' }} onClick={() => advanceLine(t.id, l.id)} title={`Mark ${LINE[l.state].next?.toLowerCase()}`} aria-label={`${l.name}: ${LINE[l.state].word}. Mark ${LINE[l.state].next?.toLowerCase()}`}>
                  {statusIcon(LINE[l.state].word)}
                  {LINE[l.state].word}
                  <ChevronRight style={{ width: 12, height: 12 }} aria-hidden="true" />
                </button>
              ) : (
                <span className="a-line-state" style={{ ['--c' as string]: LINE[l.state].c }}>{statusIcon(LINE[l.state].word)}{LINE[l.state].word}</span>
              )}
            </div>
          ))}
      </div>
      <div className="a-ticket-foot">
        <span className="a-num a-strong">{money(s, tabTotals(s, t).total)}</span>
        <div className="a-ticket-actions">
          {held && (
            <Button size="xs" icon={<Flame />} onClick={() => { fireCourse(t.id); toast('Course 2 fired.') }}>
              Fire course 2
            </Button>
          )}
          {ready && (
            <Button size="xs" icon={<Check />} onClick={() => { serveAllReady(t.id); toast('Ready dishes marked served.') }}>
              Served
            </Button>
          )}
          <Link href={`/bills?tab=${t.id}`} className="m-btn m-btn-ghost m-btn-xs">
            <span className="m-btn-label">Bill</span>
          </Link>
        </div>
      </div>
    </article>
  )
}

type CartLine = DraftLine & { key: string; name: string; price: number }

function Composer({ open, onClose, presetTable }: { open: boolean; onClose: () => void; presetTable?: string }) {
  const s = useStore()
  const [channel, setChannel] = useState<Channel>('counter')
  const [tableId, setTableId] = useState('')
  const [name, setName] = useState('')
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('all')
  const [cart, setCart] = useState<CartLine[]>([])
  const [pick, setPick] = useState<MenuItem | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setCart([])
    setQ('')
    setCat('all')
    setName('')
    if (presetTable) {
      setChannel('dine_in')
      setTableId(presetTable)
    } else {
      setChannel('counter')
      setTableId('')
    }
  }, [open, presetTable])

  const items = useMemo(() => s.menu.filter((m) => (cat === 'all' || m.categoryId === cat) && m.name.toLowerCase().includes(q.toLowerCase())), [s.menu, cat, q])
  const tables = s.tables.filter((t) => ['free', 'seated', 'ordered', 'served', 'bill_requested'].includes(t.state))
  const totals = computeBill(cart.map((l) => ({ unitPrice: l.price, qty: l.qty })), { serviceChargeBps: channel === 'dine_in' ? s.settings.serviceChargeBps : 0, taxBps: 0, taxOnServiceCharge: false, roundTo: s.settings.roundTo })
  const count = cart.reduce((a, l) => a + l.qty, 0)

  const add = (m: MenuItem, mods?: string, extra = 0) => {
    setCart((c) => {
      const key = `${m.id}|${mods ?? ''}`
      const hit = c.find((l) => l.key === key && l.course === 1)
      if (hit) return c.map((l) => (l === hit ? { ...l, qty: l.qty + 1 } : l))
      return [...c, { key, itemId: m.id, name: m.name, price: m.price + extra, qty: 1, mods, extra, course: 1 }]
    })
  }
  const setLine = (i: number, patch: Partial<CartLine>) => setCart((c) => c.map((l, k) => (k === i ? { ...l, ...patch } : l)).filter((l) => l.qty > 0))

  const valid = cart.length > 0 && (channel !== 'dine_in' || tableId)
  const submit = () => {
    if (!valid) return
    setBusy(true)
    const no = placeOrder({ channel, tableId: channel === 'dine_in' ? tableId : undefined, name, lines: cart })
    setBusy(false)
    toast(`Order #${no} sent to the kitchen.`)
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      xl
      title="New order"
      sub="Pick the channel, add dishes, then send it to the kitchen. Later courses wait until you fire them."
      onSubmit={submit}
      footer={
        <>
          <span className="a-grow">{channel === 'dine_in' ? `Includes ${s.settings.serviceChargeBps / 100}% service charge.` : 'No service charge on counter, takeaway and phone orders.'}</span>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={busy} disabled={!valid}>
            Send to kitchen{count ? ` · ${money(s, totals.total)}` : ''}
          </Button>
        </>
      }
    >
      <div className="a-compose">
        <div className="a-compose-menu">
          <div className="a-row a-wrap">
            <Tabs label="Channel" value={channel} onChange={setChannel} items={(['counter', 'takeaway', 'phone', 'dine_in'] as const).map((c) => ({ value: c, label: channelLabel(c) }))} />
            {channel === 'dine_in' ? (
              <select className="a-select" style={{ width: 200 }} value={tableId} onChange={(e) => setTableId(e.target.value)} aria-label="Table" required>
                <option value="">Choose a table</option>
                {tables.map((t) => (
                  <option key={t.id} value={t.id}>
                    Table {t.label} · {t.state === 'free' ? 'free' : `${t.guests} guests`}
                  </option>
                ))}
              </select>
            ) : (
              <input className="a-input" style={{ width: 220 }} placeholder={channel === 'phone' ? 'Caller name' : 'Guest name (optional)'} value={name} onChange={(e) => setName(e.target.value)} aria-label="Guest name" />
            )}
          </div>
          <div className="a-search">
            <Search aria-hidden="true" />
            <input className="a-input" placeholder="Search the menu" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the menu" />
          </div>
          <div className="a-chips" role="group" aria-label="Category">
            <button type="button" className="m-chip" aria-pressed={cat === 'all'} onClick={() => setCat('all')}>
              All
            </button>
            {[...s.categories].sort((a, b) => a.order - b.order).map((c) => (
              <button key={c.id} type="button" className="m-chip" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>
                {c.name}
              </button>
            ))}
          </div>
          <div className="a-compose-items">
            {items.map((m) => (
              <button key={m.id} type="button" className="a-pick" disabled={!m.available} onClick={() => (m.modGroupIds.length ? setPick(m) : add(m))} aria-label={`Add ${m.name}, ${money(s, m.price)}${m.available ? '' : ', unavailable'}`}>
                <span className={`a-item-thumb t-${m.tint}`}>
                  <Art name={m.art} />
                </span>
                <span className="a-cell-main a-grow">
                  <strong>{m.name}</strong>
                  <span className="a-row-s">
                    <Diet veg={m.diet === 'veg'} />
                    {m.available ? money(s, m.price) : 'Unavailable'}
                  </span>
                </span>
              </button>
            ))}
            {items.length === 0 && <p className="a-muted">Nothing matches “{q}”.</p>}
          </div>
        </div>

        <div className="a-cart" aria-label="Order">
          <div className="a-between" style={{ padding: '16px 16px 8px' }}>
            <span className="a-card-title">This order</span>
            <span className="m-pill">{count} {count === 1 ? 'item' : 'items'}</span>
          </div>
          <div className="a-cart-lines">
            {cart.length === 0 && <Empty art="plate" title="Nothing added yet." body="Tap a dish to add it. Dishes with options ask before adding." />}
            {cart.map((l, i) => (
              <div key={l.key + l.course} className="a-cart-line">
                <div className="a-cell-main">
                  <strong>{l.name}</strong>
                  <span>
                    {money(s, l.price)}
                    {l.mods ? ` · ${l.mods}` : ''}
                  </span>
                </div>
                <span className="a-num a-strong">{money(s, l.price * l.qty)}</span>
                <div className="a-row-s">
                  <div className="a-qty" role="group" aria-label={`Quantity of ${l.name}`}>
                    <button type="button" onClick={() => setLine(i, { qty: l.qty - 1 })} aria-label="One fewer">
                      {l.qty === 1 ? <Trash2 aria-hidden="true" /> : <Minus aria-hidden="true" />}
                    </button>
                    <output>{l.qty}</output>
                    <button type="button" onClick={() => setLine(i, { qty: l.qty + 1 })} aria-label="One more">
                      <Plus aria-hidden="true" />
                    </button>
                  </div>
                  <select className="a-select" style={{ height: 32, width: 120, fontSize: 13, paddingLeft: 12 }} value={l.course} onChange={(e) => setLine(i, { course: Number(e.target.value) })} aria-label={`Course for ${l.name}`}>
                    <option value={1}>Now</option>
                    <option value={2}>Course 2</option>
                  </select>
                </div>
                <input className="a-input" style={{ height: 32, fontSize: 13, gridColumn: '1 / -1' }} placeholder="Note for the kitchen" value={l.note ?? ''} onChange={(e) => setLine(i, { note: e.target.value })} aria-label={`Note for ${l.name}`} />
              </div>
            ))}
          </div>
          <div className="a-cart-foot">
            <div className="a-totals" style={{ paddingTop: 0, boxShadow: 'none' }}>
              <div>
                <span>Subtotal</span>
                <span>{money(s, totals.subtotal)}</span>
              </div>
              {totals.serviceCharge > 0 && (
                <div>
                  <span>Service charge</span>
                  <span>{money(s, totals.serviceCharge)}</span>
                </div>
              )}
              <div className="is-total" style={{ fontSize: 17, lineHeight: '24px' }}>
                <span>Total</span>
                <span>{money(s, totals.total)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <ModPicker item={pick} onClose={() => setPick(null)} onAdd={(m, mods, extra) => add(m, mods, extra)} />
    </Dialog>
  )
}

function ModPicker({ item, onClose, onAdd }: { item: MenuItem | null; onClose: () => void; onAdd: (m: MenuItem, mods: string, extra: number) => void }) {
  const s = useStore()
  const [chosen, setChosen] = useState<Record<string, string[]>>({})
  const groups = item ? s.modGroups.filter((g) => item.modGroupIds.includes(g.id)) : []
  useEffect(() => {
    setChosen(Object.fromEntries(groups.map((g) => [g.id, g.min === 1 && g.max === 1 ? [g.options[0].id] : []])))
  }, [item?.id])
  const opts = groups.flatMap((g) => g.options.filter((o) => chosen[g.id]?.includes(o.id)))
  const extra = opts.reduce((a, o) => a + o.price, 0)
  const missing = groups.find((g) => (chosen[g.id]?.length ?? 0) < g.min)
  return (
    <Dialog
      open={!!item}
      onClose={onClose}
      title={item?.name ?? ''}
      sub={item?.description}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!!missing}
            onClick={() => {
              if (!item) return
              onAdd(item, opts.map((o) => o.name).join(', '), extra)
              onClose()
            }}
          >
            Add · {item ? money(s, item.price + extra) : ''}
          </Button>
        </>
      }
    >
      {groups.map((g) => {
        const single = g.max === 1
        return (
          <fieldset key={g.id} className="a-stack-s" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="a-between" style={{ width: '100%', marginBottom: 12 }}>
              <span className="a-card-title">{g.name}</span>
              <span className="a-small a-muted">{g.min ? 'Required' : `Up to ${g.max}`}</span>
            </legend>
            {g.options.map((o) => (
              <label key={o.id} className="a-opt">
                <input
                  type={single ? 'radio' : 'checkbox'}
                  name={g.id}
                  checked={chosen[g.id]?.includes(o.id) ?? false}
                  onChange={(e) =>
                    setChosen((c) => {
                      const cur = c[g.id] ?? []
                      if (single) return { ...c, [g.id]: [o.id] }
                      if (e.target.checked) return cur.length >= g.max ? c : { ...c, [g.id]: [...cur, o.id] }
                      return { ...c, [g.id]: cur.filter((x) => x !== o.id) }
                    })
                  }
                />
                <span className="a-grow">{o.name}</span>
                {o.price > 0 && <span className="a-muted a-num">+{money(s, o.price)}</span>}
              </label>
            ))}
          </fieldset>
        )
      })}
    </Dialog>
  )
}

