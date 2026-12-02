'use client'

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type PointerEvent as RPointerEvent } from 'react'
import Link from 'next/link'
import { Users, Plus, Minus, QrCode, Settings2, RefreshCw, GlassWater, ConciergeBell, Receipt, Check, ArrowRightLeft, Trash2, Printer, Clock, Move, RotateCw, Armchair, UtensilsCrossed, Soup, Wallet, Sparkles, CalendarClock, TriangleAlert } from 'lucide-react'
import { useStore, money, tabTotals, openTable, closeEmptyTable, markClean, holdTable, releaseTable, newCode, ackRequest, requestBill, moveTab, upsertTable, deleteTable, upsertArea, placeTable, tableAllergy } from '@resto/core'
import { mins, since } from '@resto/core'
import { PageHead, Card, Button, Empty, Dialog, Field, Tabs, toast } from '@/components/ui'
import { stateWord, stateColor, useTick } from '@/components/bits'
import type { DiningTable, TableShape } from '@resto/core'
import { newId } from '@resto/domain'

const REQ = { water: { icon: <GlassWater />, word: 'Water' }, waiter: { icon: <ConciergeBell />, word: 'Waiter' }, bill: { icon: <Receipt />, word: 'Bill' } }
const W = 960
const STATE_ICON: Record<DiningTable['state'], typeof Users> = { free: Armchair, reserved: CalendarClock, seated: Users, ordered: UtensilsCrossed, served: Soup, bill_requested: Receipt, paid: Wallet, cleaning: Sparkles }

function Chip({ state, live, children }: { state: DiningTable['state']; live?: boolean; children?: ReactNode }) {
  const Icon = STATE_ICON[state]
  return (
    <span className={`fp-chip${live ? ' is-live' : ''}`} data-state={state} style={{ ['--c' as string]: stateColor[state] }}>
      <Icon aria-hidden="true" />
      {children ?? stateWord[state]}
    </span>
  )
}
const H = 672
const GRID = 24
const LIVE = ['seated', 'ordered', 'served', 'bill_requested']
const snap = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v / GRID) * GRID))

type Chair = { x: number; y: number; rot: number }
type Geo = { shape: TableShape; r: number; w: number; h: number; chairs: Chair[]; ext: number }

function tableGeo(seats: number, shape: TableShape): Geo {
  const n = Math.max(1, Math.min(30, seats))
  const off = 14
  if (shape === 'round') {
    const r = Math.max(26, Math.round(n * 6.5 + 14))
    const chairs = Array.from({ length: n }, (_, i) => {
      const a = -90 + (i * 360) / n
      const rad = (a * Math.PI) / 180
      return { x: (r + off) * Math.cos(rad), y: (r + off) * Math.sin(rad), rot: a + 90 }
    })
    return { shape, r, w: r * 2, h: r * 2, chairs, ext: r + off + 8 }
  }
  const c = { top: 0, right: 0, bottom: 0, left: 0 }
  if (shape === 'long') {
    const ends = n >= 7 ? 2 : 0
    c.top = Math.ceil((n - ends) / 2)
    c.bottom = n - ends - c.top
    c.left = ends ? 1 : 0
    c.right = ends ? 1 : 0
  } else {
    const order = ['top', 'bottom', 'left', 'right'] as const
    for (let i = 0; i < n; i++) c[order[i % 4]]++
  }
  let w = Math.max(shape === 'long' ? 96 : 60, Math.max(c.top, c.bottom) * 32 + 16)
  let h = Math.max(56, Math.max(c.left, c.right) * 32 + 16)
  if (shape === 'square') w = h = Math.max(w, h)
  const along = (k: number, i: number, len: number) => -len / 2 + ((i + 0.5) * len) / k
  const chairs: Chair[] = [
    ...Array.from({ length: c.top }, (_, i) => ({ x: along(c.top, i, w), y: -h / 2 - off, rot: 0 })),
    ...Array.from({ length: c.right }, (_, i) => ({ x: w / 2 + off, y: along(c.right, i, h), rot: 90 })),
    ...Array.from({ length: c.bottom }, (_, i) => ({ x: -along(c.bottom, i, w), y: h / 2 + off, rot: 180 })),
    ...Array.from({ length: c.left }, (_, i) => ({ x: -w / 2 - off, y: -along(c.left, i, h), rot: 270 })),
  ]
  return { shape, r: 0, w, h, chairs, ext: Math.max(w, h) / 2 + off + 8 }
}

function TableArt({ seats, shape, rot = 0, color, taken = 0, hotSeat, onSeat }: { seats: number; shape: TableShape; rot?: number; color: string; taken?: number; hotSeat?: number | null; onSeat?: (i: number | null) => void }) {
  const g = tableGeo(seats, shape)
  return (
    <g transform={rot ? `rotate(${rot})` : undefined} style={{ ['--c' as string]: color }}>
      {g.chairs.map((ch, i) => (
        <g key={i} transform={`translate(${ch.x.toFixed(2)} ${ch.y.toFixed(2)}) rotate(${ch.rot})`} className={`fp-seat${i < taken ? ' is-taken' : ''}${hotSeat === i ? ' is-hot' : ''}`} onPointerEnter={onSeat && (() => onSeat(i))} onPointerLeave={onSeat && (() => onSeat(null))}>
          <rect className="fp-chair" x={-11} y={-6} width={22} height={12} rx={4} />
        </g>
      ))}
      {g.shape === 'round' ? <circle className="fp-top" r={g.r} /> : <rect className="fp-top" x={-g.w / 2} y={-g.h / 2} width={g.w} height={g.h} rx={6} />}
    </g>
  )
}

function Room({ id, name }: { id: string; name: string }) {
  const wall = 'M48 48H912V624H504 M456 624H48V48'
  const door = <path className="fp-arch-2" d="M456 624V576 M456 576A48 48 0 0 1 504 624" />
  if (id === 'a-main')
    return (
      <g>
        <path className="fp-arch" d={wall} />
        {door}
        <path className="fp-arch-2" d="M160 44H320 M160 52H320 M576 44H736 M576 52H736" />
        <rect className="fp-arch-2" x={840} y={96} width={48} height={384} rx={4} />
        <path className="fp-arch-3" d="M864 104V472" />
        <path className="fp-arch-2" d="M912 528H864 M864 528V624" />
        <text className="fp-note" x={864} y={500} textAnchor="middle">Bar</text>
        <text className="fp-note" x={888} y={600} textAnchor="middle">Kitchen</text>
        <text className="fp-note" x={480} y={656} textAnchor="middle">Entrance</text>
      </g>
    )
  if (id === 'a-roof')
    return (
      <g>
        <path className="fp-arch" d="M48 48H912V624H48Z M54 54H906V618H54Z" />
        {[96, 168, 240, 312, 384].map((x) => <path key={x} className="fp-arch-3" d={`M${x} 576V618`} />)}
        <path className="fp-arch-2" d="M72 576H408V618" />
        <text className="fp-note" x={240} y={566} textAnchor="middle">Stairs</text>
        <path className="fp-arch-3" d="M144 120H816V312H144Z" strokeDasharray="3 5" />
        <text className="fp-note" x={480} y={110} textAnchor="middle">Pergola</text>
        {[120, 312, 504, 696, 888].map((x) => <rect key={x} className="fp-arch-2" x={x - 18} y={60} width={36} height={14} rx={3} />)}
      </g>
    )
  if (id === 'a-garden')
    return (
      <g>
        <path className="fp-arch" d="M48 48H912V624H504 M456 624H48V48" strokeDasharray="10 4" />
        <path className="fp-arch-3" d="M480 624V336 M384 336H576" strokeDasharray="4 6" />
        {[[120, 112, 28], [840, 120, 36], [800, 560, 30], [112, 560, 24]].map(([x, y, r]) => (
          <g key={x}>
            <circle className="fp-arch-2" cx={x} cy={y} r={r} />
            <circle className="fp-arch-3" cx={x} cy={y} r={r * 0.45} />
          </g>
        ))}
        <circle className="fp-arch-2" cx={720} cy={336} r={36} />
        <circle className="fp-arch-3" cx={720} cy={336} r={20} />
        <text className="fp-note" x={720} y={392} textAnchor="middle">Fountain</text>
        <text className="fp-note" x={480} y={656} textAnchor="middle">Garden gate</text>
      </g>
    )
  return (
    <g>
      <path className="fp-arch" d={wall} />
      {door}
      <text className="fp-note" x={480} y={656} textAnchor="middle">{name}</text>
    </g>
  )
}

export default function Floor() {
  useTick()
  const s = useStore()
  const [area, setArea] = useState(s.areas[0]?.id ?? '')
  const [sel, setSel] = useState<string | null>(null)
  const [manage, setManage] = useState(false)
  const [qr, setQr] = useState(false)
  const [arrange, setArrange] = useState(false)
  const table = s.tables.find((t) => t.id === sel)
  const count = (st: string[]) => s.tables.filter((t) => st.includes(t.state)).length
  const cur = s.areas.find((a) => a.id === area) ?? s.areas[0]
  const tables = s.tables.filter((t) => t.areaId === cur?.id)
  const seated = tables.reduce((x, t) => x + (LIVE.includes(t.state) ? t.guests ?? 0 : 0), 0)
  const seats = tables.reduce((x, t) => x + t.seats, 0)

  return (
    <div className="a-page">
      <PageHead
        title="Floor"
        sub={`${count(LIVE)} tables in use, ${count(['free'])} free, ${count(['reserved'])} held and ${count(['cleaning'])} being reset.`}
        actions={
          <>
            <Button variant="ghost" icon={<QrCode />} onClick={() => setQr(true)}>
              Table QR codes
            </Button>
            <Button icon={<Settings2 />} onClick={() => setManage(true)}>
              Manage tables
            </Button>
          </>
        }
      />

      <div className="a-between a-wrap">
        <Tabs label="Area" value={cur?.id ?? ''} onChange={(v) => { setArea(v); setSel(null) }} items={s.areas.map((a) => ({ value: a.id, label: a.name, count: s.tables.filter((t) => t.areaId === a.id && t.state === 'free').length }))} />
        <div className="a-row a-wrap" aria-label="Legend">
          {(['free', 'seated', 'ordered', 'bill_requested', 'cleaning', 'reserved'] as const).map((k) => (
            <Chip key={k} state={k}>
              {stateWord[k]}
              <b>{tables.filter((t) => (k === 'ordered' ? ['ordered', 'served'] : [k]).includes(t.state)).length}</b>
            </Chip>
          ))}
        </div>
      </div>

      <div className="a-grid" style={{ alignItems: 'start' }}>
        <section className="a-span-8 a-card fp-card" aria-label={`${cur?.name} plan`}>
          <div className="a-between a-wrap fp-bar">
            <div className="a-stack-s" style={{ gap: 2 }}>
              <span className="fp-title">{cur?.name}</span>
              <span className="a-faint a-small a-num">
                {seated} of {seats} seats taken · {tables.length} tables
              </span>
            </div>
            <div className="a-row">
              {arrange && table && table.areaId === cur?.id && (
                <Button size="xs" variant="ghost" icon={<RotateCw />} onClick={() => placeTable(table.id, table.x, table.y, ((table.rot ?? 0) + 45) % 360)}>
                  Turn {table.label}
                </Button>
              )}
              <Button size="xs" variant={arrange ? 'primary' : 'ghost'} icon={arrange ? <Check /> : <Move />} onClick={() => setArrange((a) => !a)} aria-pressed={arrange}>
                {arrange ? 'Done arranging' : 'Arrange'}
              </Button>
            </div>
          </div>
          {cur && <Plan key={cur.id} areaId={cur.id} name={cur.name} sel={sel} onSelect={setSel} arrange={arrange} />}
          {arrange && <p className="a-help fp-hint">Drag a table to move it. Arrow keys nudge the focused table, R turns it.</p>}
        </section>
        <div className="a-span-4 a-panel">
          {table ? (
            <Detail key={table.id} t={table} onMove={(to) => { setSel(to); const a = s.tables.find((x) => x.id === to)?.areaId; if (a) setArea(a) }} />
          ) : (
            <Card>
              <div className="fp-empty-art" aria-hidden="true" />
              <div className="a-empty" style={{ paddingTop: 0 }}>
                <h3>Pick a table</h3>
                <p>Hover a table or a chair to see who is there. Select one to open it, read its session code, answer a request or go to its bill.</p>
              </div>
            </Card>
          )}
        </div>
      </div>

      <ManageTables open={manage} onClose={() => setManage(false)} />
      <QrSheet open={qr} onClose={() => setQr(false)} />
    </div>
  )
}

function Plan({ areaId, name, sel, onSelect, arrange }: { areaId: string; name: string; sel: string | null; onSelect: (id: string) => void; arrange: boolean }) {
  const s = useStore()
  const ref = useRef<SVGSVGElement>(null)
  const [hot, setHot] = useState<{ id: string; seat: number | null } | null>(null)
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; ox: number; oy: number; moved: boolean } | null>(null)
  const tables = s.tables.filter((t) => t.areaId === areaId)
  const at = (e: { clientX: number; clientY: number }) => {
    const m = ref.current?.getScreenCTM()?.inverse()
    return m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m) : { x: 0, y: 0 }
  }
  const down = (e: RPointerEvent, t: DiningTable) => {
    if (!arrange) return
    const p = at(e)
    ref.current?.setPointerCapture(e.pointerId)
    setDrag({ id: t.id, x: t.x, y: t.y, ox: p.x - t.x, oy: p.y - t.y, moved: false })
  }
  const move = (e: RPointerEvent) => {
    if (!drag) return
    const p = at(e)
    const x = snap(p.x - drag.ox, 96, W - 96)
    const y = snap(p.y - drag.oy, 96, H - 96)
    if (x !== drag.x || y !== drag.y) setDrag({ ...drag, x, y, moved: true })
  }
  const up = () => {
    if (!drag) return
    if (drag.moved) placeTable(drag.id, drag.x, drag.y)
    else onSelect(drag.id)
    setDrag(null)
  }
  const key = (e: KeyboardEvent, t: DiningTable) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onSelect(t.id)
      return
    }
    if (!arrange) return
    const d = { ArrowLeft: [-GRID, 0], ArrowRight: [GRID, 0], ArrowUp: [0, -GRID], ArrowDown: [0, GRID] }[e.key]
    if (d) {
      e.preventDefault()
      placeTable(t.id, snap(t.x + d[0], 96, W - 96), snap(t.y + d[1], 96, H - 96))
    } else if (e.key === 'r' || e.key === 'R') placeTable(t.id, t.x, t.y, ((t.rot ?? 0) + 45) % 360)
  }
  const tip = hot && !drag ? tables.find((t) => t.id === hot.id) : undefined

  return (
    <div className={`fp-plan${arrange ? ' is-arranging' : ''}`}>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="fp-svg" onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(null)} role="group" aria-label={`${name} floor plan`}>
        <defs>
          <pattern id={`grid-${areaId}`} width={GRID} height={GRID} patternUnits="userSpaceOnUse">
            <path d={`M${GRID} 0V${GRID}H0`} className="fp-grid" />
          </pattern>
        </defs>
        <rect x={48} y={48} width={864} height={576} fill={`url(#grid-${areaId})`} />
        <Room id={areaId} name={name} />
        {tables.map((t) => {
          const p = drag?.id === t.id ? drag : t
          const g = tableGeo(t.seats, t.shape)
          const live = LIVE.includes(t.state)
          const req = t.request && !t.request.acked
          const isHot = hot?.id === t.id
          return (
            <g
              key={t.id}
              className={`fp-table${sel === t.id ? ' is-selected' : ''}${isHot ? ' is-hot' : ''}${drag?.id === t.id ? ' is-dragging' : ''}`}
              data-state={t.state}
              style={{ transform: `translate(${p.x}px, ${p.y}px)` }}
              role="button"
              tabIndex={0}
              aria-pressed={sel === t.id}
              aria-label={`Table ${t.label}, ${stateWord[t.state]}, ${live ? `${t.guests} of ` : ''}${t.seats} seats${req ? `, asks for ${t.request!.kind}` : ''}`}
              onClick={() => !arrange && onSelect(t.id)}
              onKeyDown={(e) => key(e, t)}
              onPointerDown={(e) => down(e, t)}
              onPointerEnter={() => setHot({ id: t.id, seat: null })}
              onPointerLeave={() => setHot((h) => (h?.id === t.id ? null : h))}
              onFocus={() => setHot({ id: t.id, seat: null })}
              onBlur={() => setHot((h) => (h?.id === t.id ? null : h))}
            >
              <circle className="fp-halo" r={g.ext} />
              {req && <circle className="fp-ping" r={g.ext - 4} />}
              <TableArt seats={t.seats} shape={t.shape} rot={t.rot} color={stateColor[t.state]} taken={live ? t.guests ?? 0 : 0} hotSeat={isHot ? hot?.seat : null} onSeat={(i) => setHot({ id: t.id, seat: i })} />
              <text className="fp-label" y={live || t.state === 'reserved' ? -2 : 5} textAnchor="middle">{t.label}</text>
              {live && t.seatedAt && <text className="fp-sub" y={13} textAnchor="middle">{mins(t.seatedAt)}</text>}
              {t.state === 'reserved' && <text className="fp-sub" y={13} textAnchor="middle">held</text>}
              {tableAllergy(s, t.id) && (
                <g className="fp-flag fp-allergy" transform={`translate(${-Math.min(g.w, g.h) / 2 * 0.7 - 6} ${-Math.min(g.w, g.h) / 2 * 0.7 - 6})`}>
                  <title>{tableAllergy(s, t.id)}</title>
                  <circle r={9} />
                  <text y={3.5} textAnchor="middle">A</text>
                </g>
              )}
              {req && (
                <g className="fp-flag" transform={`translate(${Math.min(g.w, g.h) / 2 * 0.7 + 6} ${-Math.min(g.w, g.h) / 2 * 0.7 - 6})`}>
                  <circle r={9} />
                  <text y={3.5} textAnchor="middle">!</text>
                </g>
              )}
            </g>
          )
        })}
      </svg>
      {tip && <Tip t={tip} seat={hot?.seat ?? null} />}
    </div>
  )
}

function Tip({ t, seat }: { t: DiningTable; seat: number | null }) {
  const s = useStore()
  const g = tableGeo(t.seats, t.shape)
  const tab = s.tabs.find((x) => x.id === t.tabId)
  const totals = tab ? tabTotals(s, tab) : undefined
  const live = LIVE.includes(t.state)
  const below = t.y - g.ext < 200
  const style = { left: `${(t.x / W) * 100}%`, top: `${((below ? t.y + g.ext : t.y - g.ext) / H) * 100}%` }
  if (seat !== null) {
    const taken = live && seat < (t.guests ?? 0)
    return (
      <div className={`fp-tip is-seat${below ? ' is-below' : ''}`} style={style} role="status">
        <span className="a-dot" style={{ background: taken ? stateColor[t.state] : 'var(--line-strong)' }} />
        <span>
          Seat {seat + 1} of {t.seats} · <span className="a-muted">{taken ? 'taken' : t.state === 'reserved' ? 'held' : 'empty'}</span>
        </span>
      </div>
    )
  }
  return (
    <div className={`fp-tip${below ? ' is-below' : ''}`} style={style} role="status">
      <div className="a-between">
        <span className="fp-tip-name">Table {t.label}</span>
        <Chip state={t.state} live={live} />
      </div>
      <div className="fp-seats" aria-hidden="true">
        {Array.from({ length: t.seats }, (_, i) => <i key={i} style={live && i < (t.guests ?? 0) ? { background: stateColor[t.state] } : undefined} />)}
      </div>
      <dl className="fp-tip-kv">
        <dt>Guests</dt>
        <dd>{live ? `${t.guests} of ${t.seats}` : `${t.seats} seats`}</dd>
        {live && t.seatedAt && (<><dt>Seated</dt><dd>{mins(t.seatedAt)}</dd></>)}
        {totals && t.state !== 'seated' && (<><dt>Running</dt><dd>{money(s, totals.total)} · {totals.items} items</dd></>)}
        {live && t.server && (<><dt>Server</dt><dd>{t.server}</dd></>)}
        {t.state === 'reserved' && (<><dt>Held for</dt><dd>{t.reservedFor}</dd></>)}
        {tableAllergy(s, t.id) && (<><dt>Allergy</dt><dd className="a-danger">{tableAllergy(s, t.id)!.replace('Allergy: ', '')}</dd></>)}
        {t.request && (<><dt>Asks for</dt><dd>{REQ[t.request.kind].word} · {since(t.request.at)}{t.request.acked ? ' · on it' : ''}</dd></>)}
      </dl>
    </div>
  )
}

function Detail({ t, onMove }: { t: DiningTable; onMove: (id: string) => void }) {
  const s = useStore()
  const [guests, setGuests] = useState(Math.min(2, t.seats))
  const [hold, setHold] = useState(false)
  const [note, setNote] = useState('')
  const [move, setMove] = useState(false)
  const tab = s.tabs.find((x) => x.id === t.tabId)
  const totals = tab ? tabTotals(s, tab) : undefined
  const live = ['seated', 'ordered', 'served', 'bill_requested'].includes(t.state)
  const area = s.areas.find((a) => a.id === t.areaId)
  const free = s.tables.filter((x) => x.state === 'free' && x.seats >= (t.guests ?? 1))

  return (
    <Card>
      <div className="a-between" style={{ alignItems: 'flex-start' }}>
        <div className="a-stack-s" style={{ gap: 8 }}>
          <span className="a-eyebrow">
            {area?.name} · {t.seats} seats
          </span>
          <span className="fp-detail-name">{t.label}</span>
        </div>
        <Chip state={t.state} live={live} />
      </div>
      <Seating t={t} />

      {tableAllergy(s, t.id) && (
        <div className="a-banner" style={{ background: 'var(--danger-soft)', boxShadow: 'none' }}>
          <TriangleAlert />
          <span>{tableAllergy(s, t.id)}. The kitchen sees it on every ticket.</span>
        </div>
      )}

      {t.request && (
        <div className="a-banner" style={{ background: 'color-mix(in oklab, var(--pop-sky) 14%, transparent)', boxShadow: 'none' }}>
          {REQ[t.request.kind].icon}
          <span className="a-grow">
            Asks for {t.request.kind === 'water' ? 'water' : t.request.kind === 'waiter' ? 'a waiter' : 'the bill'} · {since(t.request.at)}
            {t.request.acked && <span className="a-muted"> · on it</span>}
          </span>
          {!t.request.acked ? (
            <Button size="xs" onClick={() => ackRequest(t.id)}>
              On it
            </Button>
          ) : (
            <Button size="xs" icon={<Check />} onClick={() => { ackRequest(t.id, true); toast(`Request at Table ${t.label} closed.`) }}>
              Done
            </Button>
          )}
        </div>
      )}

      {t.state === 'free' && (
        <div className="a-stack">
          <div className="a-field">
            <span className="a-field-label" id="guests-label">Guests</span>
            <div className="m-stepper" role="group" aria-labelledby="guests-label" style={{ height: 48, alignSelf: 'flex-start' }}>
              <button type="button" aria-label="One fewer guest" disabled={guests <= 1} onClick={() => setGuests((g) => g - 1)}>
                <Minus aria-hidden="true" style={{ width: 16, height: 16 }} />
              </button>
              <output aria-live="polite">{guests}</output>
              <button type="button" aria-label="One more guest" disabled={guests >= 20} onClick={() => setGuests((g) => g + 1)}>
                <Plus aria-hidden="true" style={{ width: 16, height: 16 }} />
              </button>
            </div>
            {guests > t.seats && <p className="a-help">More guests than seats. Add chairs or merge a table.</p>}
          </div>
          <Button variant="primary" block onClick={() => { openTable(t.id, guests); toast(`Table ${t.label} opened for ${guests}.`) }}>
            Open table for {guests}
          </Button>
          {!hold ? (
            <Button variant="ghost" block icon={<Clock />} onClick={() => setHold(true)}>
              Hold for a booking
            </Button>
          ) : (
            <form className="a-row" onSubmit={(e) => { e.preventDefault(); holdTable(t.id, note || 'Held'); toast(`Table ${t.label} held.`) }}>
              <input className="a-input" placeholder="Name and time, e.g. Joshi · 20:00" value={note} onChange={(e) => setNote(e.target.value)} aria-label="Booking note" autoFocus />
              <Button type="submit">Hold</Button>
            </form>
          )}
        </div>
      )}

      {t.state === 'reserved' && (
        <div className="a-stack">
          <p className="a-muted">Held for {t.reservedFor}.</p>
          <Button variant="primary" block onClick={() => { openTable(t.id, Math.min(t.seats, 4)); toast(`Table ${t.label} seated.`) }}>
            Seat the booking
          </Button>
          <Button variant="ghost" block onClick={() => releaseTable(t.id)}>
            Release the hold
          </Button>
        </div>
      )}

      {t.state === 'cleaning' && (
        <div className="a-stack">
          <p className="a-muted">Paid and being reset. Mark it free once the table is clean and laid.</p>
          <Button variant="primary" block icon={<Check />} onClick={() => { markClean(t.id); toast(`Table ${t.label} is free.`) }}>
            Mark table reset
          </Button>
        </div>
      )}

      {live && (
        <div className="a-stack">
          <div className="a-stack-s">
            <div className="a-between">
              <span className="a-field-label">Session code</span>
              <Button size="xs" variant="ghost" icon={<RefreshCw />} onClick={() => { newCode(t.id); toast('New code made. The old one stopped working.') }}>
                New code
              </Button>
            </div>
            <div className="a-code" aria-label={`Session code ${t.code?.split('').join(' ')}`}>
              {t.code?.split('').map((d, i) => <span key={i}>{d}</span>)}
            </div>
            <p className="a-help">Guests type this after scanning the table QR. It stops working when the bill is paid.</p>
          </div>
          <dl className="a-kv">
            <dt>Guests</dt>
            <dd>{t.guests}</dd>
            <dt>Seated</dt>
            <dd>{t.seatedAt ? mins(t.seatedAt) : '—'}</dd>
            <dt>Server</dt>
            <dd>{t.server}</dd>
            <dt>Items</dt>
            <dd>{totals?.items ?? 0}</dd>
            <dt>Running total</dt>
            <dd className="a-strong">{totals ? money(s, totals.total) : '—'}</dd>
          </dl>
          <div className="a-stack-s">
            <Link href={`/orders?table=${t.id}`} className="m-btn m-btn-primary m-btn-block">
              <span className="m-btn-label">
                <Plus aria-hidden="true" />
                Add order
              </span>
            </Link>
            {tab && tab.lines.length > 0 && (
              <div className="a-row">
                <Link href={`/bills?tab=${tab.id}`} className="m-btn m-btn-secondary a-grow">
                  <span className="m-btn-label">Open bill</span>
                </Link>
                {t.state !== 'bill_requested' && (
                  <Button className="a-grow" onClick={() => { requestBill(tab.id); toast(`Bill requested for Table ${t.label}.`) }}>
                    Ask for bill
                  </Button>
                )}
              </div>
            )}
            <div className="a-row">
              <Button variant="ghost" className="a-grow" icon={<ArrowRightLeft />} onClick={() => setMove(true)}>
                Move
              </Button>
              {tab && tab.lines.length === 0 && (
                <Button variant="ghost" className="a-grow" onClick={() => { closeEmptyTable(t.id); toast(`Table ${t.label} closed.`) }}>
                  Close table
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      <Dialog open={move} onClose={() => setMove(false)} title={`Move Table ${t.label}`} sub="The order, bill and session code move with the party. The old table goes to cleaning.">
        {free.length === 0 ? (
          <Empty title="No free table fits this party." body="Free up a table or reset one that is being cleaned." />
        ) : (
          <div className="a-area-grid">
            {free.map((x) => (
              <button
                key={x.id}
                type="button"
                className="m-table"
                data-state="free"
                style={{ height: 96 }}
                onClick={() => {
                  if (!tab) return
                  moveTab(tab.id, x.id)
                  setMove(false)
                  onMove(x.id)
                  toast(`Table ${t.label} moved to ${x.label}.`)
                }}
              >
                <span className="m-table-num" style={{ fontSize: 32 }}>{x.label}</span>
                <span className="a-table-seats">
                  <Users aria-hidden="true" />
                  {x.seats} · {s.areas.find((a) => a.id === x.areaId)?.name}
                </span>
              </button>
            ))}
          </div>
        )}
      </Dialog>
    </Card>
  )
}

function Seating({ t }: { t: DiningTable }) {
  const [hot, setHot] = useState<number | null>(null)
  const g = tableGeo(t.seats, t.shape)
  const live = LIVE.includes(t.state)
  const taken = live ? t.guests ?? 0 : 0
  const m = g.ext + 6
  const set = (n: number) => upsertTable({ id: t.id, label: t.label, areaId: t.areaId, seats: n, shape: t.shape })
  return (
    <div className="fp-seating">
      <svg viewBox={`${-m} ${-m} ${m * 2} ${m * 2}`} className="fp-svg fp-mini" data-state={t.state} aria-hidden="true">
        <g className="fp-table is-mini">
          <TableArt seats={t.seats} shape={t.shape} color={stateColor[t.state]} taken={taken} hotSeat={hot} onSeat={setHot} />
          <text className="fp-label" y={5} textAnchor="middle">{hot !== null ? `Seat ${hot + 1}` : t.label}</text>
        </g>
      </svg>
      <div className="a-between">
        <span className="a-small a-muted a-num">{hot !== null ? `Seat ${hot + 1} is ${hot < taken ? 'taken' : 'empty'}` : live ? `${taken} of ${t.seats} seats taken` : `${t.seats} chairs`}</span>
        {t.state === 'free' && (
          <div className="m-stepper fp-chairs" role="group" aria-label="Chairs at this table">
            <button type="button" aria-label="Remove a chair" disabled={t.seats <= 1} onClick={() => set(t.seats - 1)}>
              <Minus aria-hidden="true" style={{ width: 14, height: 14 }} />
            </button>
            <output aria-live="polite">{t.seats}</output>
            <button type="button" aria-label="Add a chair" disabled={t.seats >= 20} onClick={() => set(t.seats + 1)}>
              <Plus aria-hidden="true" style={{ width: 14, height: 14 }} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function ShapePreview({ seats, shape }: { seats: number; shape: TableShape }) {
  const g = tableGeo(seats, shape)
  const m = Math.max(g.ext + 6, 72)
  return (
    <svg viewBox={`${-m} ${-m} ${m * 2} ${m * 2}`} className="fp-svg fp-mini fp-preview" aria-label={`${shape} table with ${seats} chairs`} role="img">
      <g className="fp-table is-mini" data-state="free">
        <TableArt seats={seats} shape={shape} color="var(--accent)" />
        <text className="fp-label" y={5} textAnchor="middle">{seats}</text>
      </g>
    </svg>
  )
}

function ManageTables({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore()
  const [edit, setEdit] = useState<{ id: string; label: string; areaId: string; seats: string; shape: TableShape; auto?: boolean } | null>(null)
  const [areaName, setAreaName] = useState('')
  const save = () => {
    if (!edit) return
    if (s.tables.some((t) => t.label.toLowerCase() === edit.label.trim().toLowerCase() && t.id !== edit.id)) return toast(`There is already a Table ${edit.label}.`, { tone: 'danger' })
    upsertTable({ id: edit.id, label: edit.label.trim(), areaId: edit.areaId, seats: Math.max(1, Number(edit.seats) || 1), shape: edit.shape })
    toast(`Table ${edit.label} saved.`)
    setEdit(null)
  }
  return (
    <Dialog open={open} onClose={onClose} title="Manage tables" sub="Add, rename and remove tables. Tables in use cannot be removed." wide>
      {edit ? (
        <form className="a-form" onSubmit={(e) => { e.preventDefault(); save() }}>
          <Field label="Table name" htmlFor="t-label">
            <input id="t-label" className="a-input" value={edit.label} onChange={(e) => setEdit({ ...edit, label: e.target.value })} required autoFocus />
          </Field>
          <Field label="Area" htmlFor="t-area">
            <select id="t-area" className="a-select" value={edit.areaId} onChange={(e) => setEdit({ ...edit, areaId: e.target.value })}>
              {s.areas.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Seats" htmlFor="t-seats">
            <input id="t-seats" className="a-input" type="number" min={1} max={20} value={edit.seats} onChange={(e) => { const n = Number(e.target.value) || 1; setEdit({ ...edit, seats: e.target.value, shape: edit.auto ? (n >= 6 ? 'long' : n <= 3 ? 'round' : 'square') : edit.shape }) }} required />
          </Field>
          <Field label="Shape" htmlFor="t-shape">
            <select id="t-shape" className="a-select" value={edit.shape} onChange={(e) => setEdit({ ...edit, shape: e.target.value as TableShape, auto: false })}>
              <option value="square">Square</option>
              <option value="round">Round</option>
              <option value="long">Long</option>
            </select>
          </Field>
          <div className="is-full fp-preview-wrap">
            <ShapePreview seats={Math.max(1, Math.min(20, Number(edit.seats) || 1))} shape={edit.shape} />
            <p className="a-help">The table takes its shape from the chair count. Pick a shape to override it.</p>
          </div>
          <div className="is-full a-row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
            <Button type="submit" variant="primary">Save table</Button>
          </div>
        </form>
      ) : (
        <>
          <div className="a-row a-wrap">
            <Button variant="primary" icon={<Plus />} onClick={() => setEdit({ id: newId(), label: '', areaId: s.areas[0]?.id ?? '', seats: '4', shape: 'square', auto: true })}>
              Add table
            </Button>
            <form className="a-row a-grow" onSubmit={(e) => { e.preventDefault(); if (!areaName.trim()) return; upsertArea({ id: newId(), name: areaName.trim() }); toast(`${areaName.trim()} added.`); setAreaName('') }}>
              <input className="a-input" placeholder="New area, e.g. Private room" value={areaName} onChange={(e) => setAreaName(e.target.value)} aria-label="New area name" />
              <Button type="submit">Add area</Button>
            </form>
          </div>
          <div className="a-card is-flush" style={{ boxShadow: 'var(--shadow-1)' }}>
            <div className="a-table-wrap">
              <table className="a-table">
                <thead>
                  <tr>
                    <th>Table</th>
                    <th>Area</th>
                    <th className="is-num">Seats</th>
                    <th>State</th>
                    <th className="is-actions"><span className="a-sr">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {s.tables.map((t) => (
                    <tr key={t.id}>
                      <td className="a-strong">{t.label}</td>
                      <td>{s.areas.find((a) => a.id === t.areaId)?.name}</td>
                      <td className="is-num">{t.seats}</td>
                      <td><Chip state={t.state} /></td>
                      <td className="is-actions">
                        <Button size="xs" variant="ghost" onClick={() => setEdit({ id: t.id, label: t.label, areaId: t.areaId, seats: String(t.seats), shape: t.shape })}>Edit</Button>
                        <Button size="xs" variant="ghost" icon={<Trash2 />} aria-label={`Remove Table ${t.label}`} disabled={t.state !== 'free'} onClick={() => { deleteTable(t.id); toast(`Table ${t.label} removed.`, { action: 'Undo', onAction: () => { upsertTable({ ...t }); placeTable(t.id, t.x, t.y, t.rot) } }) }} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </Dialog>
  )
}

function QrSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore()
  const [urls, setUrls] = useState<Record<string, string>>({})
  const link = (id: string) => `https://puzzles.octate.app/t/${id}`
  const key = useMemo(() => s.tables.map((t) => t.id).join(), [s.tables])
  useEffect(() => {
    if (!open) return
    import('qrcode')
      .then(({ default: QRCode }) => Promise.all(s.tables.map(async (t) => [t.id, await QRCode.toDataURL(link(t.id), { margin: 1, width: 280, color: { dark: '#1b1a17', light: '#ffffff' } })] as const)))
      .then((x) => setUrls(Object.fromEntries(x)))
      .catch(() => toast('Could not make the QR codes. Try again.', { tone: 'danger' }))
  }, [open, key])
  const print = () => {
    const w = window.open('', '_blank', 'width=900,height=700')
    if (!w) return toast('Allow pop-ups to print the QR sheet.', { tone: 'danger' })
    w.document.write(`<!doctype html><title>Table QR codes</title><style>body{font-family:Arial,sans-serif;margin:24px;display:grid;grid-template-columns:repeat(3,1fr);gap:16px}div{border:1px solid #ddd;border-radius:16px;padding:20px;text-align:center;break-inside:avoid}img{width:180px;height:180px}h2{margin:8px 0 4px;font-size:28px}p{margin:0;color:#666;font-size:12px}</style>${s.tables.map((t) => `<div><img src="${urls[t.id]}"><h2>Table ${t.label}</h2><p>Scan to see the menu and order</p></div>`).join('')}<script>onload=()=>print()<\/script>`)
    w.document.close()
  }
  return (
    <Dialog open={open} onClose={onClose} title="Table QR codes" sub="Each code opens Puzzles' menu for that table. Guests still need the session code to order." wide footer={<><Button variant="ghost" onClick={onClose}>Close</Button><Button variant="primary" icon={<Printer />} onClick={print} disabled={!Object.keys(urls).length}>Print sheet</Button></>}>
      <div className="a-qr-sheet">
        {s.tables.map((t) => (
          <div key={t.id} className="a-qr-card">
            {urls[t.id] ? <img src={urls[t.id]} alt={`QR code for Table ${t.label}`} /> : <div className="m-skel" style={{ width: 140, height: 140 }} />}
            <strong>{t.label}</strong>
            <span>{s.areas.find((a) => a.id === t.areaId)?.name}</span>
          </div>
        ))}
      </div>
    </Dialog>
  )
}
