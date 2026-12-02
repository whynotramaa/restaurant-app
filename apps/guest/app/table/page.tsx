'use client'

import { useEffect, useState } from 'react'
import { BellRing, GlassWater, Minus, Plus, Receipt, ShoppingBag } from 'lucide-react'
import { currentUser, draftTotal, guestAsk, joinTable, leaveFeedback, linkFor, money, tableOrder, tabTotals, useStore, type DraftLine, type GuestRequestKind, type Line, type Tab } from '@resto/core'
import { deviceKey, useMounted, useParams, useTick, BASE } from '@/lib/web'
import { Art, CodeInput, Shell, Sheet, Stars, Status, toast } from '@/components/ui'
import { flyToCart, MenuBrowser } from '@/components/menu'

const LINE: Record<Line['state'], [string, string]> = { held: ['Waiting to fire', 'status-reserved'], sent: ['Sent', 'status-seated'], preparing: ['Cooking', 'status-ordered'], ready: ['On its way', 'success'], served: ['Served', 'status-free'], voided: ['Cancelled', 'danger'] }
const ASKS: { kind: GuestRequestKind; label: string; icon: typeof BellRing }[] = [
  { kind: 'waiter', label: 'Waiter', icon: BellRing },
  { kind: 'water', label: 'Water', icon: GlassWater },
  { kind: 'bill', label: 'Bill', icon: Receipt },
]

export default function TablePage() {
  const mounted = useMounted()
  const params = useParams()
  if (!mounted || !params) return <div className="g-shell" />
  return <TableFlow tableId={params.get('t') ?? ''} />
}

function TableFlow({ tableId }: { tableId: string }) {
  const s = useStore()
  const [device] = useState(deviceKey)
  const user = currentUser(s)
  const { table, link, joined, blocked } = linkFor(s, device, tableId)
  const lastTab = link?.tabId ? s.tabs.find((t) => t.id === link.tabId) : undefined
  useTick()

  if (!table)
    return (
      <Shell>
        <section className="g-hero">
          <h1>This QR code does not match a table.</h1>
          <p>Ask a waiter for help, or browse the menu from the home page.</p>
          <a className="m-btn m-btn-secondary" href={`${BASE}/`}>See the menu</a>
        </section>
      </Shell>
    )

  if (lastTab?.status === 'paid') return <Paid tab={lastTab} label={table.label} />

  const right = <span className="m-pill">Table {table.label}</span>
  if (!table.tabId)
    return (
      <Shell right={right}>
        <section className="g-hero m-pat m-pat-doodle">
          <Art name="bell" />
          <h1>Your waiter opens this table when you sit down.</h1>
          <p>Browse the menu while you wait. Ordering starts once you have the table code.</p>
        </section>
        <MenuBrowser user={user} lockedNote="Ordering opens once your waiter opens the table." />
      </Shell>
    )

  if (!joined) return <Join device={device} tableId={tableId} label={table.label} blocked={blocked} />
  return <Ordering device={device} tableId={tableId} />
}

function Join({ device, tableId, label, blocked }: { device: string; tableId: string; label: string; blocked: boolean }) {
  const s = useStore()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [ok, setOk] = useState(false)
  const enter = (v: string) => {
    setCode(v)
    setError('')
    if (v.length < s.settings.codeLength) return
    const r = joinTable(device, tableId, v)
    if (r.ok) {
      setOk(true)
      toast(r.msg)
    } else {
      setError(r.msg)
      setTimeout(() => setCode(''), 500)
    }
  }
  return (
    <Shell right={<span className="m-pill">Table {label}</span>}>
      <section className="g-hero m-pat m-pat-doodle">
        <h1>Welcome to table {label}.</h1>
        <p>Enter the {s.settings.codeLength}-digit code your waiter shows you. It changes for every party, so only your table can order here.</p>
        <CodeInput length={s.settings.codeLength} value={code} onChange={enter} state={blocked ? 'blocked' : ok ? 'ok' : error ? 'error' : undefined} label="Table code" />
        {blocked ? <p className="g-danger" role="alert">Too many wrong codes. A waiter is on the way to help.</p> : error ? <p className="g-danger" role="alert">{error}</p> : null}
      </section>
      <MenuBrowser user={currentUser(s)} lockedNote="Enter the table code above to order." />
    </Shell>
  )
}

function useCart(tableId: string) {
  const key = `puzzles-cart-${tableId}`
  const [lines, setLines] = useState<DraftLine[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? '[]') as DraftLine[]
    } catch {
      return []
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(lines))
    } catch {}
  }, [key, lines])
  return [lines, setLines] as const
}

function Ordering({ device, tableId }: { device: string; tableId: string }) {
  const s = useStore()
  const user = currentUser(s)
  const table = s.tables.find((t) => t.id === tableId)!
  const tab = s.tabs.find((t) => t.id === table.tabId)
  const [view, setView] = useState<'menu' | 'table'>('menu')
  const [lines, setLines] = useCart(tableId)
  const [cartOpen, setCartOpen] = useState(false)
  const count = lines.reduce((a, l) => a + l.qty, 0)

  const add = (line: DraftLine, from: HTMLElement) => {
    const art = s.menu.find((m) => m.id === line.itemId)?.art ?? 'plate'
    flyToCart(from, art)
    setLines((ls) => {
      const i = ls.findIndex((l) => l.itemId === line.itemId && l.mods === line.mods && l.note === line.note)
      return i >= 0 ? ls.map((l, k) => (k === i ? { ...l, qty: l.qty + line.qty } : l)) : [...ls, line]
    })
  }
  const send = () => {
    const r = tableOrder(device, tableId, lines)
    if (!r.ok) return toast(r.msg, true)
    setLines([])
    setCartOpen(false)
    setView('table')
    toast(r.msg)
  }
  const live = tab?.lines.length ?? 0

  return (
    <Shell right={<span className="m-pill">Table {table.label}</span>}>
      <div className="m-seg" style={{ width: '100%' }} role="tablist" aria-label="View">
        <span className="m-seg-thumb" aria-hidden="true" style={{ width: 'calc(50% - 4px)', transform: view === 'table' ? 'translateX(100%)' : 'none' }} />
        <button type="button" role="tab" aria-pressed={view === 'menu'} aria-selected={view === 'menu'} onClick={() => setView('menu')}>Menu</button>
        <button type="button" role="tab" aria-pressed={view === 'table'} aria-selected={view === 'table'} onClick={() => setView('table')}>Your table{live ? ` · ${live}` : ''}</button>
      </div>
      {view === 'menu' ? <MenuBrowser user={user} onAdd={add} /> : tab ? <TableView tab={tab} tableId={tableId} /> : null}
      {!user ? (
        <a className="g-card" href={`${BASE}/me`} style={{ textDecoration: 'none' }}>
          <h3>Collect points on this bill</h3>
          <p className="g-muted">Sign in with your email and tonight's bill earns points. Takes a minute.</p>
        </a>
      ) : null}
      <div className="g-dock">
        <button type="button" className={`m-cartbar${count ? '' : ' is-hidden'}`} onClick={() => setCartOpen(true)} aria-label={`Your order, ${count} ${count === 1 ? 'item' : 'items'}`}>
          <span className="m-cartbar-count"><b key={count} className="g-bump">{count}</b> {money(s, draftTotal(s, lines))}</span>
          <span className="m-btn m-btn-primary"><ShoppingBag size={18} /> Review order</span>
        </button>
      </div>
      <Sheet
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title="Your order"
        sub={`Goes straight to the kitchen for table ${table.label}. Pay at the table when you are done.`}
        footer={<button type="button" className="m-btn m-btn-primary m-btn-block" disabled={!count} onClick={send}>Send to the kitchen · {money(s, draftTotal(s, lines))}</button>}
      >
        <div className="g-lines">
          {lines.map((l, i) => {
            const m = s.menu.find((x) => x.id === l.itemId)!
            return (
              <div key={`${l.itemId}${i}`} className="g-line">
                <span>
                  {m.name}
                  {l.mods || l.note ? <small className="g-muted" style={{ display: 'block' }}>{[l.mods, l.note].filter(Boolean).join(' · ')}</small> : null}
                </span>
                <div className="m-stepper" role="group" aria-label={`${m.name} quantity`}>
                  <button type="button" aria-label="One fewer" onClick={() => setLines((ls) => (l.qty <= 1 ? ls.filter((_, k) => k !== i) : ls.map((x, k) => (k === i ? { ...x, qty: x.qty - 1 } : x))))}><Minus size={18} /></button>
                  <output>{l.qty}</output>
                  <button type="button" aria-label="One more" onClick={() => setLines((ls) => ls.map((x, k) => (k === i ? { ...x, qty: x.qty + 1 } : x)))}><Plus size={18} /></button>
                </div>
              </div>
            )
          })}
        </div>
        {!lines.length ? <p className="g-muted">Your order is empty.</p> : null}
      </Sheet>
    </Shell>
  )
}

function origin(l: Line) {
  return l.origin.kind === 'guest' ? `Ordered from ${l.origin.device === 'Guest phone' ? 'a phone at the table' : l.origin.device}` : `Added by ${l.origin.name}`
}

function TableView({ tab, tableId }: { tab: Tab; tableId: string }) {
  const s = useStore()
  const t = tabTotals(s, tab)
  const table = s.tables.find((x) => x.id === tableId)
  const asked = table?.request && !table.request.acked ? table.request.kind : undefined
  return (
    <>
      <section className="g-section" aria-labelledby="ask">
        <h2 id="ask">Need something?</h2>
        <div className="g-asks">
          {ASKS.map((a) => (
            <button key={a.kind} type="button" disabled={asked === a.kind} className={`m-btn ${asked === a.kind ? 'm-btn-primary' : 'm-btn-secondary'}`} onClick={() => { guestAsk(tableId, a.kind); toast(a.kind === 'bill' ? 'Your server is bringing the bill.' : 'Your server is on the way.') }}>
              <a.icon size={18} /> {asked === a.kind ? 'Coming' : a.label}
            </button>
          ))}
        </div>
      </section>
      <section className="g-section" aria-labelledby="orders">
        <h2 id="orders">Your orders</h2>
        <div className="g-card">
          {tab.lines.length ? (
            <div className="g-lines">
              {tab.lines.map((l) => (
                <div key={l.id} className="g-line">
                  <span className={l.state === 'voided' ? 'is-void' : ''}>
                    {l.qty} × {l.name}
                    <small className="g-muted" style={{ display: 'block' }}>{origin(l)}</small>
                  </span>
                  <Status token={LINE[l.state][1]} live={l.state === 'preparing'}>{LINE[l.state][0]}</Status>
                </div>
              ))}
            </div>
          ) : (
            <p className="g-muted">Nothing ordered yet. Add dishes from the menu.</p>
          )}
        </div>
      </section>
      <section className="g-section" aria-labelledby="bill">
        <h2 id="bill">Running bill</h2>
        <div className="g-card g-totals">
          <div><span>Subtotal</span><span>{money(s, t.subtotal)}</span></div>
          {t.discount ? <div><span>Discount</span><span>−{money(s, t.discount)}</span></div> : null}
          {t.serviceCharge ? <div><span>Service charge</span><span>{money(s, t.serviceCharge)}</span></div> : null}
          <div className="is-total"><span>Total</span><span>{money(s, t.total)}</span></div>
          <p className="g-muted" style={{ margin: 0 }}>Pay by cash, card or QR when your server brings the bill.</p>
        </div>
      </section>
    </>
  )
}

function Paid({ tab, label }: { tab: Tab; label: string }) {
  const s = useStore()
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [sent, setSent] = useState(false)
  return (
    <Shell right={<span className="m-pill">Table {label}</span>}>
      <section className="g-hero m-pat m-pat-doodle">
        <span className="m-sticker m-sticker-mint">Paid</span>
        <Art name="chiya" />
        <h1>Thank you for dining with us.</h1>
        <p>Bill #{tab.billNo} · {money(s, tabTotals(s, tab).total)}</p>
        {tab.receiptKey ? <a className="m-btn m-btn-primary" href={`${BASE}/receipt?b=${tab.id}&k=${tab.receiptKey}`}>View receipt and collect points</a> : null}
      </section>
      <section className="g-card" aria-labelledby="rate">
        <h3 id="rate">How was it?</h3>
        {sent ? (
          <p className="g-muted">Thanks. The owner reads every rating.</p>
        ) : (
          <>
            <Stars label="Rating" value={rating} onChange={setRating} />
            <label className="g-field">
              <span>Anything to add</span>
              <textarea className="m-input" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What did you love, or what should we fix?" />
            </label>
            <button type="button" className="m-btn m-btn-ink" disabled={!rating} onClick={() => { leaveFeedback({ rating, comment: comment.trim(), table: label, billNo: tab.billNo }); setSent(true) }}>Send rating</button>
          </>
        )}
      </section>
    </Shell>
  )
}
